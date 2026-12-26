const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { initialState, update, portable, validate, greeting, homeworkBuckets } = require('../src/core/model.cjs')
const { openStore } = require('../src/core/store.cjs')

function run(state, type, data = {}) {
  update(state, type, data)
  return validate(state)
}

test('first launch starts clean and onboarding persists only configured subjects', () => {
  const state = initialState()
  assert.equal(state.onboarded, false)
  assert.equal(state.tabs[0].name, 'Subjects')
  assert.deepEqual(state.tabs[0].folders, [])
  const next = run(state, 'onboard', { name: ' Sam ', mode: 'dark', subjects: ['History', 'Physics'], tab: 'Tutoring' })
  assert.equal(next.profile.name, 'Sam')
  assert.deepEqual(next.appearance, { theme: 'classic', mode: 'dark' })
  assert.deepEqual(next.tabs.map(t => t.name), ['Subjects', 'Tutoring'])
  assert.deepEqual(next.tabs[0].folders.map(f => f.name), ['History', 'Physics'])
  assert.throws(() => run(next, 'onboard'), /already/)
})

test('tab and folder order persist by ID and editing retains assignment ownership', () => {
  const state = initialState()
  const root = state.tabs[0]
  run(state, 'tab.save', { name: 'Tutoring', icon: 'book', color: '#AABBCC' })
  const tab = state.tabs[1]
  run(state, 'tab.move', { id: tab.id, target: root.id })
  assert.equal(state.tabs[0].id, tab.id)
  run(state, 'folder.save', { tabId: root.id, name: 'Physics', subtitle: 'Year 11', showSubtitle: true, color: '#FF0088' })
  run(state, 'folder.save', { tabId: root.id, name: 'Mathematics' })
  const subject = root.folders[0]
  run(state, 'folder.move', { tabId: root.id, id: root.folders[1].id, target: subject.id })
  assert.equal(root.folders[1].id, subject.id)
  run(state, 'homework.save', { title: 'Lab', folderId: subject.id, due: '2026-11-27', priority: 'high' })
  run(state, 'folder.save', { id: subject.id, tabId: root.id, name: 'Science', subtitle: 'Term 2', showSubtitle: false })
  assert.equal(root.folders[1].name, 'Science')
  assert.equal(state.homework[0].folderId, subject.id)
  run(state, 'folder.delete', { tabId: root.id, id: subject.id })
  assert.equal(state.homework[0].folderId, null)
  assert.equal(state.homework[0].title, 'Lab')
  assert.throws(() => run(state, 'tab.delete', { id: root.id }), /Subjects/)
})

test('assignment dates and priorities are validated and due today uses the local date', () => {
  const state = initialState()
  assert.throws(() => run(state, 'homework.save', { title: 'Report', due: '2026-02-29' }), /date/)
  for (const [title, due] of [['Past', '2026-11-26'], ['Today', '2026-11-27'], ['Soon', '2026-12-03'], ['Seventh day', '2026-12-04'], ['Later', '2026-12-05'], ['No date', '']]) {
    run(state, 'homework.save', { title, due, priority: 'high' })
  }
  const now = new Date(2026, 10, 27, 13)
  assert.equal(greeting('Sam', now), 'Good afternoon, Sam')
  const result = homeworkBuckets(state.homework, now)
  assert.deepEqual(result.overdue.map(x => x.title), ['Past'])
  assert.deepEqual(result.today.map(x => x.title), ['Today'])
  assert.deepEqual(result.upcoming.map(x => x.title), ['Soon', 'Seventh day'])
  assert.deepEqual(result.future.map(x => x.title), ['Soon', 'Seventh day', 'Later'])
  const tomorrow = homeworkBuckets(state.homework, new Date(2026, 10, 28, 13))
  assert.deepEqual(tomorrow.future.map(x => x.title), ['Soon', 'Seventh day', 'Later'])
  run(state, 'homework.toggle', { id: state.homework[0].id })
  assert.ok(state.homework[0].completedAt)
  const saved = state.homework[0]
  const completionDate = saved.completedAt
  run(state, 'homework.save', { ...saved, completed: true })
  assert.equal(saved.completedAt, completionDate)
  run(state, 'homework.save', { ...saved, completed: false })
  assert.equal(saved.completedAt, null)
  run(state, 'homework.toggle', { id: state.homework.find(item => item.title === 'Later').id })
  assert.deepEqual(homeworkBuckets(state.homework, now).future.map(x => x.title), ['Soon', 'Seventh day'])
  run(state, 'todo.save', { title: 'Personal task' })
  assert.equal(state.homework.length, 6)
  assert.equal(state.todos.length, 1)
})

test('configuration exports omit local data and imports append with new identifiers', () => {
  const source = initialState()
  run(source, 'onboard', { name: 'Private Name', subjects: ['History'] })
  const folder = source.tabs[0].folders[0]
  folder.connection = { path: '/private/archive', dev: '1', ino: '2' }
  run(source, 'homework.save', { title: 'Private work', folderId: folder.id })
  const exported = portable(source)
  assert.doesNotMatch(JSON.stringify(exported), /Private|archive|connection/)
  const destination = initialState()
  run(destination, 'onboard', { name: 'New user', subjects: ['Biology'] })
  const legacy = { ...exported, appearance: { theme: 'dark', glass: 35 } }
  const imported = run(destination, 'config.import', { config: legacy, appearance: true })
  assert.deepEqual(imported.appearance, { theme: 'classic', mode: 'dark' })
  assert.deepEqual(portable(imported).appearance, { theme: 'classic', mode: 'dark' })
  assert.equal(imported.profile.name, 'New user')
  assert.deepEqual(imported.tabs[0].folders.map(f => f.name), ['Biology', 'History'])
  assert.notEqual(imported.tabs[0].folders[1].id, folder.id)
  assert.equal(imported.tabs[0].folders[1].connection, null)
  assert.throws(() => run(imported, 'config.import', { config: { ...exported, version: 99 } }), /version/)
})

test('local store serializes edits and reopens their last committed state', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-store-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const store = await openStore(dir)
  await Promise.all([store.change('profile', { name: 'Sam' }), store.change('appearance', { theme: 'blue', mode: 'light' })])
  const file = path.join(dir, 'workspace.json')
  const legacy = JSON.parse(await fs.readFile(file, 'utf8'))
  legacy.appearance.glass = 35
  await fs.writeFile(file, JSON.stringify(legacy))
  const reopened = await openStore(dir)
  assert.equal(reopened.snapshot().profile.name, 'Sam')
  assert.deepEqual(reopened.snapshot().appearance, { theme: 'blue', mode: 'light' })
  await assert.rejects(store.change('homework.save', { title: '' }), /title/)
  assert.deepEqual(store.snapshot(), reopened.snapshot())
})

test('bad configuration recovers from last good backup and future schema stays untouched', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-store-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'workspace.json')
  const store = await openStore(dir)
  await store.change('profile', { name: 'First' })
  await store.change('profile', { name: 'Second' })
  await fs.writeFile(file, '{broken')
  const recovered = await openStore(dir)
  assert.equal(recovered.snapshot().profile.name, 'First')
  assert.ok(recovered.notice)
  assert.ok((await fs.readdir(dir)).some(name => name.startsWith('workspace-damaged-')))
  await fs.writeFile(file, JSON.stringify({ version: 99 }))
  await assert.rejects(openStore(dir), /newer/)
  assert.deepEqual(JSON.parse(await fs.readFile(file)), { version: 99 })
})

test('when neither file is valid, originals are preserved and the store fails closed', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-store-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'workspace.json')
  await fs.writeFile(file, 'bad-data')
  await assert.rejects(openStore(dir), /recovery/)
  assert.equal(await fs.readFile(file, 'utf8'), 'bad-data')
})

test('a clean workspace imports primary styling and the exported order without local connections', () => {
  const source = initialState()
  run(source, 'tab.save', { id: 'subjects', tabId: '', name: 'Classes', icon: 'book', color: '#123456' })
  run(source, 'tab.save', { name: 'Tutorials' })
  run(source, 'tab.move', { id: source.tabs[1].id, target: 'subjects' })
  run(source, 'folder.save', { tabId: 'subjects', name: 'History', subtitle: 'Semester 2' })
  const exported = portable(source)
  exported.tabs[1].folders[0].connection = { path: '/private/injected', dev: '1', ino: '2' }
  const imported = run(initialState(), 'config.import', { config: exported })
  assert.deepEqual(imported.tabs.map(tab => tab.name), ['Tutorials', 'Classes'])
  assert.equal(imported.tabs[1].id, 'subjects')
  assert.equal(imported.tabs[1].color, '#123456')
  assert.equal(imported.tabs[1].folders[0].connection, null)
})

test('stale connection operations cannot replace a new grant or add its recents', () => {
  const state = initialState()
  run(state, 'folder.save', { tabId: 'subjects', name: 'History' })
  const id = state.tabs[0].folders[0].id
  const first = { path: path.resolve(os.tmpdir(), 'root-a'), dev: '1', ino: '10' }
  const second = { path: path.resolve(os.tmpdir(), 'root-b'), dev: '1', ino: '20' }
  run(state, 'folder.connection', { tabId: 'subjects', id, connection: first, expected: null })
  run(state, 'folder.connection', { tabId: 'subjects', id, connection: second, expected: first })
  assert.throws(() => run(state, 'recent.add', { folderId: id, parts: ['Exam.pdf'], expected: first }), /changed/)
  assert.throws(() => run(state, 'folder.connection', { tabId: 'subjects', id, connection: null, expected: first }), /changed/)
  assert.deepEqual(state.tabs[0].folders[0].connection, second)
  assert.deepEqual(state.recent, [])
})

test('folder colour saves independently and accepts saturated and neutral shades', () => {
  const state = initialState()
  run(state, 'folder.save', { tabId: 'subjects', name: 'Physics', subtitle: 'Year 11', description: 'Field notes' })
  const folder = state.tabs[0].folders[0]
  const before = { ...folder }
  for (const color of ['#000000', '#FFFFFF', '#FF4242', '']) {
    run(state, 'folder.colour', { tabId: 'subjects', id: folder.id, color })
    assert.deepEqual(folder, { ...before, color })
  }
  assert.throws(() => run(state, 'folder.colour', { tabId: 'subjects', id: folder.id, color: '#FFF' }), /valid colour/)
})
