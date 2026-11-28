const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { _electron: electron } = require('playwright-core')
const { initialState } = require('../src/core/model.cjs')

const root = path.resolve(__dirname, '..')
const resetName = 'Reset App to Initial Setup'

async function fixture(t, mode) {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-e2e-reset-'))
  let running
  t.after(async () => {
    await running?.close()
    await fs.rm(profile, { recursive: true, force: true })
  })
  return {
    profile,
    async open() {
      running = await electron.launch({
        executablePath: require('electron'), args: ['.'], cwd: root,
        env: { ...process.env, NODE_ENV: mode, SCHOLAR_TEMP_PROFILE: profile }
      })
      const page = await running.firstWindow()
      page.setDefaultTimeout(5000)
      return { running, page }
    },
    async close() {
      await running.close()
      running = undefined
    }
  }
}

test('workspace reset confirms, clears the local workspace and stays reset after restart', { timeout: 60000 }, async t => {
  const setup = await fixture(t, 'production')
  const exported = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-reset-external-'))
  t.after(() => fs.rm(exported, { recursive: true, force: true }))
  await fs.writeFile(path.join(exported, 'Original.txt'), 'Original document')
  await fs.writeFile(path.join(exported, 'Export.json'), '{}')
  const { running, page } = await setup.open()
  const heading = page.getByRole('heading', { name: 'Make Scholar yours' })
  await heading.waitFor()
  await page.getByLabel('Preferred name').fill('Reset QA')
  await page.getByLabel('Subject name').fill('Physics')
  await page.getByRole('button', { name: 'Add subject', exact: true }).click()
  await page.getByLabel('Extra tab (optional)').fill('Tutoring')
  await page.getByLabel('Appearance').selectOption('dark')
  await page.getByRole('button', { name: 'Open Scholar' }).click()
  await page.getByRole('heading', { name: /Reset QA/ }).waitFor()

  await running.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    globalThis.resetPrompts = []
    dialog.showMessageBox = async (_window, options) => {
      globalThis.resetPrompts.push(options)
      return { response: globalThis.resetPrompts.length === 1 ? 0 : 1 }
    }
  }, exported)

  await page.getByRole('navigation').getByRole('button', { name: 'Physics', exact: true }).click()
  await page.getByRole('button', { name: 'Resources', exact: true }).click()
  await page.getByRole('button', { name: 'Connect folder', exact: true }).click()
  await page.getByText('Original.txt', { exact: true }).waitFor()
  const populated = await page.evaluate(async () => {
    const api = window.scholar
    const { state } = await api.load()
    const folderId = state.tabs[0].folders[0].id
    await api.change('homework.save', { title: 'Assignment', folderId, completed: true })
    const withTodo = await api.change('todo.save', { title: 'Task' })
    await api.change('todo.toggle', { id: withTodo.todos[0].id })
    await api.change('record.save', { folderId, kind: 'note', title: 'Note', description: 'Private details' })
    await api.change('appearance', { theme: 'purple' })
    await api.change('dashboard', { panelWidth: 400, sections: { subjects: false } })
    await api.remember(folderId, ['Original.txt'])
    localStorage.setItem('reset-test', 'sample')
    return (await api.load()).state
  })
  assert.equal(populated.tabs.length, 2)
  assert.equal(populated.homework.length, 1)
  assert.ok(populated.todos[0].completedAt)
  assert.equal(populated.records.length, 1)
  assert.equal(populated.recent.length, 1)
  assert.deepEqual(populated.appearance, { theme: 'purple', mode: 'dark' })

  const recovery = 'workspace-damaged-12345678-abcd-abcd-abcd-123456789abc.json'
  const interrupted = 'workspace.json.12345678-abcd-abcd-abcd-123456789abc.tmp'
  await fs.writeFile(path.join(setup.profile, recovery), JSON.stringify(populated))
  await fs.writeFile(path.join(setup.profile, interrupted), JSON.stringify(populated))
  await fs.writeFile(path.join(setup.profile, 'unrelated.txt'), 'keep')
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const reset = page.getByRole('button', { name: resetName, exact: true })
  await reset.click()
  await page.getByRole('heading', { name: 'Developer Options', exact: true }).waitFor()
  await page.waitForFunction(() => document.querySelector('[data-action="workspace-reset"]')?.disabled === false)
  assert.deepEqual(await page.evaluate(async () => (await window.scholar.load()).state), populated)
  const [prompt] = await running.evaluate(() => globalThis.resetPrompts)
  assert.deepEqual(prompt.buttons, ['Cancel', 'Reset App'])
  assert.equal(prompt.defaultId, 0)
  assert.equal(prompt.cancelId, 0)
  assert.match([prompt.message, prompt.detail].join(' '), /permanently erase all locally stored Scholar data/i)

  await reset.click()
  await heading.waitFor()
  assert.deepEqual(await page.evaluate(async () => (await window.scholar.load()).state), initialState())
  assert.equal(await page.evaluate(() => localStorage.getItem('reset-test')), null)
  assert.equal(await page.getByLabel('Preferred name').inputValue(), '')
  assert.equal(await page.getByLabel('Appearance').inputValue(), 'system')
  for (const name of ['workspace.json', 'workspace.previous.json', recovery, interrupted]) {
    await assert.rejects(fs.access(path.join(setup.profile, name)), { code: 'ENOENT' })
  }
  assert.equal(await fs.readFile(path.join(setup.profile, 'unrelated.txt'), 'utf8'), 'keep')
  assert.equal(await fs.readFile(path.join(exported, 'Original.txt'), 'utf8'), 'Original document')
  assert.equal(await fs.readFile(path.join(exported, 'Export.json'), 'utf8'), '{}')

  await setup.close()
  const reopened = await setup.open()
  await reopened.page.getByRole('heading', { name: 'Make Scholar yours' }).waitFor()
  assert.deepEqual(await reopened.page.evaluate(async () => (await window.scholar.load()).state), initialState())
  await reopened.page.getByRole('button', { name: 'Skip for now', exact: true }).click()
  await reopened.page.getByRole('button', { name: 'Settings', exact: true }).click()
  await reopened.running.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1 })
  })
  await reopened.page.getByRole('button', { name: resetName, exact: true }).click()
  await reopened.page.getByRole('heading', { name: 'Make Scholar yours' }).waitFor()
  assert.deepEqual(await reopened.page.evaluate(async () => (await window.scholar.load()).state), initialState())
})
