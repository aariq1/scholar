const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { packager } = require('@electron/packager')
const manifest = require('../package.json')
const { checkLicenceInputs, includeReleaseLicences } = require('./package-licences.cjs')

const root = path.resolve(__dirname, '..')
const [platform = process.platform, arch = platform === process.platform ? process.arch : 'x64'] =
  process.argv.slice(2).filter(arg => arg !== '--production')

async function packageApp() {
  if (!['win32', 'darwin'].includes(platform) || !['x64', 'arm64'].includes(arch)) {
    throw new Error('Use npm run package -- [darwin|win32] [arm64|x64] [--production].')
  }
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-package-'))
  try {
    const pdf = path.join(root, 'node_modules', 'pdfjs-dist')
    await checkLicenceInputs(root, pdf)
    const vendor = path.join(tmp, 'vendor', 'pdfjs')
    await fs.mkdir(path.join(vendor, 'build'), { recursive: true })
    const included = ['LICENSE', 'standard_fonts', 'cmaps', 'iccs', 'wasm', 'build/pdf.mjs', 'build/pdf.worker.mjs']
    await Promise.all([
      fs.cp(path.join(root, 'src'), path.join(tmp, 'src'), { recursive: true }),
      fs.copyFile(path.join(root, 'LICENSE'), path.join(tmp, 'LICENSE')),
      fs.copyFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), path.join(tmp, 'THIRD_PARTY_NOTICES.md')),
      fs.mkdir(path.join(tmp, 'licenses')).then(() => Promise.all(
        ['LICENSE', 'LICENSES.chromium.html'].map(name =>
          fs.copyFile(path.join(root, 'node_modules', 'electron', 'dist', name), path.join(tmp, 'licenses', 'Electron-' + name)))
      )),
      fs.mkdir(path.join(tmp, 'assets')).then(() => Promise.all(
        ['scholar.png', 'scholar-dock.png'].map(name =>
          fs.copyFile(path.join(root, 'assets', name), path.join(tmp, 'assets', name)))
      )),
      fs.writeFile(path.join(tmp, 'package.json'), JSON.stringify({
        name: manifest.name, productName: manifest.productName, version: manifest.version,
        description: manifest.description, main: manifest.main, private: true,
        scholarAppId: manifest.scholarAppId
      }, null, 2)),
      ...included.map(name => fs.cp(path.join(pdf, name), path.join(vendor, name), { recursive: true }))
    ])

    const output = await packager({
      dir: tmp, name: manifest.productName, executableName: manifest.productName,
      platform, arch, out: path.join(root, 'dist'),
      overwrite: true, asar: true, prune: false,
      appBundleId: manifest.scholarAppId, appVersion: manifest.version,
      electronVersion: manifest.devDependencies.electron,
      ...(platform === 'darwin' ? {
        icon: path.join(root, 'assets', 'scholar.icns'),
        ...(process.platform === 'darwin' ? { osxSign: {
          identity: '-', identityValidation: false, continueOnError: false,
          preAutoEntitlements: false, preEmbedProvisioningProfile: false,
          optionsForFile: () => ({ hardenedRuntime: false })
        } } : {})
      } : {
        icon: path.join(root, 'assets', 'scholar.ico'),
        win32metadata: { CompanyName: 'Scholar', requestedExecutionLevel: 'asInvoker' }
      })
    })
    for (const directory of output) {
      await includeReleaseLicences(root, pdf, directory, platform, manifest.productName)
      console.log(directory)
    }
  } finally {
    await fs.rm(tmp, { recursive: true, force: true })
  }
}

packageApp().catch(error => { console.error(error); process.exitCode = 1 })
