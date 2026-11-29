const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const { createRequire } = require('node:module')
const path = require('node:path')
const { extractFile } = createRequire(require.resolve('@electron/packager'))('@electron/asar')

const fontHashes = {
  'LiberationSans-Bold.ttf': '361c61b82d575c5c35fd9157fda8b0194bcfcd0d88ea8521a4fb5dd53d33dddc',
  'LiberationSans-BoldItalic.ttf': 'a224075ac17495ad0a3af3bc0a419ac0704a8b3fd1095456201fb9b095fc281d',
  'LiberationSans-Italic.ttf': '832b4406dbef23628800d3aaad21048534ac84d7e3ad955be83b8172ed8ef512',
  'LiberationSans-Regular.ttf': 'f8ace1f892b2bd9dc1792ba7f097fa7588f84fed48321480e04de5390828221f'
}
const sourceHashes = {
  'liberation-fonts-1.07.4.tar.gz': 'ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406',
  'chromium-ffmpeg-9db86ce.tar.gz': '35e823d0d6b71c99bc89e59d2e0e1ba6af4fbd7589c4a1b1d05d7aa00621ccbc',
  'electron-ffmpeg-build-45.5.0.tar.gz': 'a90bb10a71294eb622e18cdd4bc321e6412baf2c835250a89b6fa3dcc3c311d9',
  LICENSE_FFMPEG: '246041b6ecf9bc32d718a62c57877c78b5eb397b6467e74ed7ae2626ab189c30',
  'PDFJS_STANDARD_FONTS.md': 'f21d2a0f65f7dd53bbe42ca51b40c4331f566fe91a71e689682c1b762889c47e'
}
const pdfNotices = [
  'LICENSE', 'cmaps/LICENSE', 'iccs/LICENSE', 'standard_fonts/LICENSE_FOXIT', 'standard_fonts/LICENSE_LIBERATION',
  'wasm/LICENSE_JBIG2', 'wasm/LICENSE_OPENJPEG', 'wasm/LICENSE_PDFJS_JBIG2', 'wasm/LICENSE_PDFJS_OPENJPEG',
  'wasm/LICENSE_PDFJS_QCMS', 'wasm/LICENSE_PDFJS_QUICKJS', 'wasm/LICENSE_QCMS', 'wasm/LICENSE_QUICKJS'
]

function checkHash(contents, expected, file) {
  assert.equal(createHash('sha256').update(contents).digest('hex'), expected,
    `Licensing inputs changed for ${file}. Verify corresponding source and notices before packaging.`)
}

async function checkLicenceInputs(root, pdf) {
  const manifest = require(path.join(root, 'package.json'))
  assert.equal(manifest.devDependencies.electron, '45.5.0', 'Review the FFmpeg sources for this Electron release.')
  assert.equal(require(path.join(pdf, 'package.json')).version, '6.5.438', 'Review the notices and source for this PDF.js release.')
  for (const [file, hash] of Object.entries(fontHashes)) {
    checkHash(await fs.readFile(path.join(pdf, 'standard_fonts', file)), hash, file)
  }
  for (const [file, hash] of Object.entries(sourceHashes)) {
    checkHash(await fs.readFile(path.join(root, 'vendor', 'release-licences', file)), hash, file)
  }
}

async function includeReleaseLicences(root, pdf, directory, platform, name) {
  const archive = platform === 'darwin' ? path.join(directory, `${name}.app`, 'Contents', 'Resources', 'app.asar') :
    path.join(directory, 'resources', 'app.asar')
  const licences = path.join(directory, 'licenses')
  const files = [
    [path.join(root, 'LICENSE'), 'Scholar-LICENSE', 'LICENSE'],
    [path.join(root, 'THIRD_PARTY_NOTICES.md'), 'THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_NOTICES.md'],
    [path.join(directory, 'LICENSE'), 'Electron-LICENSE'],
    [path.join(directory, 'LICENSES.chromium.html'), 'Electron-LICENSES.chromium.html'],
    ...pdfNotices.map(file => [path.join(pdf, file), `pdfjs/${file}`, `vendor/pdfjs/${file}`]),
    ...Object.keys(sourceHashes).map(file => [path.join(root, 'vendor', 'release-licences', file), file])
  ]

  for (const [file, hash] of Object.entries(fontHashes)) {
    checkHash(extractFile(archive, path.join('vendor', 'pdfjs', 'standard_fonts', file)), hash, file)
  }
  for (const bundled of ['Electron-LICENSE', 'Electron-LICENSES.chromium.html']) {
    assert.ok(extractFile(archive, path.join('licenses', bundled)).length, `Missing ${bundled} in app archive`)
  }
  for (const [source, file, archivePath] of files) {
    const contents = await fs.readFile(source)
    assert.ok(contents.length, `Empty licence or source file: ${source}`)
    if (archivePath) assert.ok(extractFile(archive, path.normalize(archivePath)).equals(contents), `Mismatched notice: ${archivePath}`)
    if (sourceHashes[file]) checkHash(contents, sourceHashes[file], file)
    const target = path.join(licences, file)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, contents)
  }
}

module.exports = { checkLicenceInputs, includeReleaseLicences }
