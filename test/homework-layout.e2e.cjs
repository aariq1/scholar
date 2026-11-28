const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { _electron: electron } = require('playwright-core')
const { initialState, update } = require('../src/core/model.cjs')
const { themes } = require('../src/shared/themes.mjs')

test('homework date and priority stay within their columns in every appearance', { timeout: 60000 }, async t => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-e2e-layout-'))
  let app
  t.after(async () => {
    await app?.close()
    await fs.rm(profile, { recursive: true, force: true })
  })
  const state = initialState()
  update(state, 'onboard', {})
  update(state, 'homework.save', { title: 'Layout example', due: '2026-11-28' })
  await fs.writeFile(path.join(profile, 'workspace.json'), JSON.stringify(state))
  app = await electron.launch({
    executablePath: require('electron'), args: ['.'],
    env: { ...process.env, SCHOLAR_TEMP_PROFILE: profile }, cwd: path.resolve(__dirname, '..')
  })
  const page = await app.firstWindow()
  page.setDefaultTimeout(5000)
  const editor = page.locator('#editor')
  for (const { id, name } of themes) {
    for (const mode of ['light', 'dark']) {
      await page.evaluate(appearance => window.scholar.change('appearance', appearance), { theme: id, mode })
      await page.reload()
      await page.getByRole('button', { name: 'All Homework', exact: true }).click()
      await page.getByRole('button', { name: 'Edit homework Layout example' }).click()
      for (const [width, zoom] of [[1320, 1], [780, 1], [780, 2]]) {
        await app.evaluate(({ BrowserWindow }, [size, zoomFactor]) => {
          const window = BrowserWindow.getAllWindows()[0]
          window.setContentSize(size, 650)
          window.webContents.setZoomFactor(zoomFactor)
        }, [width, zoom])
        await page.waitForFunction(size => Math.abs(innerWidth - size) <= 2, width / zoom)
        const fields = await editor.locator('.homework-fields').evaluate(row => {
          const box = selector => row.querySelector(selector).getBoundingClientRect().toJSON()
          return { subject: box('[name="folderId"]'), due: box('[name="due"]'),
            trigger: box('.due-trigger'), priority: box('[name="priority"]'),
            column: box('.due-field'), control: box('.due-control'),
            gap: parseFloat(getComputedStyle(row).columnGap) }
        })
        const context = name + ' ' + mode + ' at ' + width / zoom + ' CSS px'
        assert.ok(fields.due.right <= fields.column.right + .5, context + ' ' + JSON.stringify(fields))
        assert.ok(fields.priority.left - fields.due.right >= fields.gap - .5, context)
        if (zoom === 1) {
          assert.ok(fields.due.left - fields.subject.right >= fields.gap - .5, context)
          assert.ok(Math.abs(fields.due.top - fields.subject.top) <= .5, context)
        } else {
          assert.ok(fields.due.top > fields.subject.bottom, context)
        }
        assert.ok(fields.trigger.right <= fields.due.right, context)
        assert.ok(Math.abs(fields.due.bottom - fields.priority.bottom) <= .5, context + ' ' + JSON.stringify(fields))
        assert.ok(Math.abs(fields.due.top - fields.priority.top) <= .5, context + ' ' + JSON.stringify(fields))
      }
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1))
      await page.getByRole('button', { name: 'Open due date calendar' }).click()
      await page.getByRole('dialog', { name: 'Due date calendar' }).waitFor()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
    }
  }
})
