const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { connect, list, resolveFile, watchFolder, pastPapers } = require('../src/main/files.cjs')

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-files-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'Subject')
  await fs.mkdir(root)
  return { dir, root, grant: await connect(root) }
}

test('reads original nested folders and matches Past Papers directory variants', async t => {
  const { root, grant } = await fixture(t)
  await fs.mkdir(path.join(root, 'Past_Papers'))
  await fs.mkdir(path.join(root, 'Notes'))
  await fs.writeFile(path.join(root, 'Past Papers.pdf'), 'fictional')
  await fs.writeFile(path.join(root, 'Past_Papers', 'Exam.pdf'), 'contents')
  const top = await list(grant, [])
  assert.deepEqual(top.map(e => e.name), ['Notes', 'Past_Papers', 'Past Papers.pdf'])
  assert.deepEqual(pastPapers(top).map(e => e.name), ['Past_Papers'])
  const [exam] = await list(grant, ['Past_Papers'])
  assert.equal(exam.size, 8)
  assert.equal((await resolveFile(grant, exam.parts)).file, path.join(grant.path, 'Past_Papers', 'Exam.pdf'))
})

test('rejects traversal and symbolic links and retains missing grant metadata', async t => {
  const { dir, root, grant } = await fixture(t)
  await fs.writeFile(path.join(dir, 'secret.pdf'), 'private')
  if (process.platform !== 'win32') {
    await fs.symlink(path.join(dir, 'secret.pdf'), path.join(root, 'shortcut.pdf'))
  }
  assert.deepEqual(await list(grant, []), [])
  await assert.rejects(resolveFile(grant, ['..', 'secret.pdf']), /path/)
  await assert.rejects(resolveFile(grant, ['shortcut.pdf']))
  await fs.rename(root, root + '-moved')
  await fs.mkdir(root)
  await assert.rejects(list(grant, []), /changed/)
})

test('watchers report live creation, modification, rename and deletion in nested folders', { timeout: 12000 }, async t => {
  const { root, grant } = await fixture(t)
  await fs.mkdir(path.join(root, 'Notes'))
  let revision = 0
  const watcher = await watchFolder(grant, () => { revision += 1 })
  t.after(() => watcher.close())
  const file = path.join(root, 'Notes', 'Draft.txt')
  const renamed = path.join(root, 'Notes', 'Final.txt')
  for (const [action, names, expectedSize] of [
    [() => fs.writeFile(file, 'a'), ['Draft.txt'], 1],
    [() => fs.appendFile(file, 'bcd'), ['Draft.txt'], 4],
    [() => fs.rename(file, renamed), ['Final.txt'], 4],
    [() => fs.rm(renamed), [], undefined]
  ]) {
    const before = revision
    await action()
    for (let attempt = 0; revision === before && attempt < 60; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    assert.ok(revision > before, 'the watcher published a change')
    const entries = await list(grant, ['Notes'])
    assert.deepEqual(entries.map(e => e.name), names)
    assert.equal(entries[0]?.size, expectedSize)
  }
})
