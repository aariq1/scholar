const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { _electron: electron } = require('playwright-core')
const manifest = require('../package.json')

async function smoke() {
  const { productName: name, version } = manifest
  const platform = process.platform
  if (!['darwin', 'win32'].includes(platform)) throw new Error('Run the package smoke test on macOS or Windows.')
  const output = path.resolve(__dirname, '../dist', `${name}-${platform}-${process.arch}`)
  const executable = platform === 'darwin' ? path.join(output, name + '.app', 'Contents', 'MacOS', name) :
    path.join(output, name + '.exe')
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-e2e-package-'))
  let running
  try {
    running = await electron.launch({
      executablePath: process.argv[2] ?? executable, timeout: 25_000,
      env: { ...process.env, NODE_ENV: 'production', SCHOLAR_TEMP_PROFILE: profile }
    })
    const page = await running.firstWindow()
    page.setDefaultTimeout(8000)
    const onboarding = page.getByRole('heading', { name: 'Make Scholar yours' })
    await onboarding.waitFor()
    const actual = await running.evaluate(({ app, BrowserWindow, nativeImage }) => {
      const window = BrowserWindow.getAllWindows()[0]
      return {
        packaged: app.isPackaged, name: app.getName(), version: app.getVersion(), title: window.getTitle(),
        profile: app.getPath('userData'), prefs: window.webContents.getLastWebPreferences(),
        icon: nativeImage.createFromPath(app.getAppPath() + '/assets/scholar.png').getSize()
      }
    })
    assert.equal(actual.packaged, true)
    assert.equal(actual.name, name)
    assert.equal(actual.version, version)
    assert.equal(actual.title, name)
    assert.equal(await fs.realpath(actual.profile), await fs.realpath(profile))
    assert.equal(actual.prefs.contextIsolation, true)
    assert.equal(actual.prefs.sandbox, true)
    assert.deepEqual(actual.icon, { width: 1024, height: 1024 })
    assert.deepEqual(await page.evaluate(async () => ({
      title: document.title,
      node: typeof window.require,
      pdf: await fetch('/pdf/build/pdf.mjs').then(response => response.ok),
      worker: await fetch('/pdf/build/pdf.worker.mjs').then(response => response.ok)
    })), { title: name, node: 'undefined', pdf: true, worker: true })

    await page.getByLabel('Preferred name').fill('Package smoke fixture')
    await page.getByRole('button', { name: 'Open Scholar' }).click()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await page.getByRole('heading', { name: 'Developer Options', exact: true }).waitFor()
    assert.equal(await page.locator('#about .about-row').innerText(), `${name} - Version ${version}`)
    await running.evaluate(({ dialog }) => {
      dialog.showMessageBox = async (_window, options) => {
        if (options.defaultId !== 0 || options.cancelId !== 0 || options.buttons.join(',') !== 'Cancel,Reset App') {
          throw new Error('Unexpected reset confirmation')
        }
        return { response: 1 }
      }
    })
    await page.getByRole('button', { name: 'Reset App to Initial Setup', exact: true }).click()
    await onboarding.waitFor()
    assert.equal(await page.getByLabel('Preferred name').inputValue(), '')
    await assert.rejects(fs.access(path.join(profile, 'workspace.json')), { code: 'ENOENT' })
    console.log(`${name} ${version} launched with bundled assets and reset a disposable workspace to onboarding.`)
  } finally {
    await running?.close()
    await fs.rm(profile, { recursive: true, force: true })
  }
}

smoke().catch(error => { console.error(error); process.exitCode = 1 })
