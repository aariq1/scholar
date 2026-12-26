const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, net, protocol, shell } = require('electron')
const fs = require('node:fs/promises')
const { realpathSync } = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { pathToFileURL } = require('node:url')
const { changes, portable, readPortable, sameGrant } = require('../core/model.cjs')
const { openStore, atomicWrite } = require('../core/store.cjs')
const files = require('./files.cjs')
const { resolveTheme, themeStyles } = require('../shared/themes.mjs')
const paletteSheet = themeStyles()

const manifest = require('../../package.json')
const name = manifest.productName
const origin = 'scholar://workspace'
const appIcon = path.join(app.getAppPath(), 'assets', 'scholar.png')
const configLimit = 2_000_000
const workspaceReset = require('./workspace-reset.cjs').createWorkspaceReset()
const testProfile = process.env.SCHOLAR_TEMP_PROFILE
app.setName(name)
if (process.platform === 'win32') app.setAppUserModelId(manifest.scholarAppId)
protocol.registerSchemesAsPrivileged([
  { scheme: 'scholar', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
])

let store
let window
let watch
let watchGeneration = 0
let stagedConfig
let appearanceWrite

async function asset(request) {
  const url = new URL(request.url)
  if (url.host !== 'workspace') return new Response(null, { status: 404 })
  const relative = decodeURIComponent(url.pathname)
  if (relative === '/') {
    const theme = startupTheme()
    const html = await fs.readFile(path.join(__dirname, '../renderer/index.html'), 'utf8')
    const themedHtml = html.replace('<html lang="en-AU">',
      `<html lang="en-AU" data-theme="${theme.id}" data-scheme="${theme.scheme}">`)
    return new Response(themedHtml, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
    })
  }
  if (relative === '/themes.css') return new Response(paletteSheet, { headers: { 'Content-Type': 'text/css' } })
  if (relative === '/styles.css') {
    return net.fetch(pathToFileURL(path.join(__dirname, '../renderer/styles.css')).href)
  }
  const allowed = [
    /^\/ui\/[a-z-]+\.(mjs|css)$/,
    /^\/shared\/(dates|file-names|themes)\.mjs$/,
    /^\/assets\/scholar\.png$/,
    /^\/pdf\/build\/pdf\.(mjs|worker\.mjs)$/,
    /^\/pdf\/(cmaps|standard_fonts|wasm|iccs)\/[a-z0-9_+.-]+$/i
  ]
  if (!allowed.some(rule => rule.test(relative))) return new Response(null, { status: 404 })
  if (relative.split('/').some(part => part === '.' || part === '..')) return new Response(null, { status: 404 })
  const appRoot = app.getAppPath()
  const location = relative.startsWith('/ui/') ? 'src/renderer/' + relative.slice(4) :
    relative.startsWith('/shared/') ? 'src' + relative :
    relative.startsWith('/pdf/') ? pdfAssets(relative.slice(5)) : relative.slice(1)
  return net.fetch(pathToFileURL(path.join(appRoot, location)).href)
}

function pdfAssets(name) {
  return path.join(app.isPackaged ? 'vendor/pdfjs' : 'node_modules/pdfjs-dist', name)
}

function startupTheme() {
  return resolveTheme(store.read(state => state.appearance), nativeTheme.shouldUseDarkColors)
}

function themed(state) {
  nativeTheme.themeSource = state.appearance.mode
}

function findFolder(id) {
  const located = store.read(state => {
    for (const tab of state.tabs) {
      const folder = tab.folders.find(item => item.id === id)
      if (folder) return { folder, tabId: tab.id }
    }
  })
  if (!located) throw new Error('This workspace folder is no longer available.')
  return located
}

function matchesConnection(id, original) {
  const { folder } = findFolder(id)
  if (!sameGrant(folder.connection, original)) {
    throw new Error('The folder connection changed. Try again.')
  }
}

function stopWatching() {
  watchGeneration++
  watch?.close()
  watch = undefined
}

function installHandlers() {
  function handle(channel, action) {
    ipcMain.handle(channel, async (event, data) => {
      if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame ||
          event.senderFrame.url !== origin + '/') {
        throw new Error('This request must come from the Scholar app.')
      }
      if (channel !== 'workspace:reset') {
        return workspaceReset.track(() => action(data))
      }
      return action(data)
    })
  }
  handle('workspace:load', () => ({
    state: store.snapshot(), notice: store.notice, platform: process.platform, version: manifest.version
  }))
  handle('workspace:reset', () => {
    const directory = app.getPath('userData')
    return workspaceReset.reset(window, directory, async () => {
      stopWatching()
      stagedConfig = undefined
      store = await openStore(directory)
      themed(store.snapshot())
    })
  })
  handle('workspace:change', async ({ type, data }) => {
    if (!changes.has(type)) throw new Error('Unsupported workspace change.')
    const write = store.change(type, data)
    if (type !== 'appearance' && type !== 'onboard') return write

    appearanceWrite = write
    try {
      const next = await write
      themed(next)
      return next
    } finally {
      if (appearanceWrite === write) appearanceWrite = undefined
    }
  })
  handle('resources:connect', async ({ id }) => {
    const original = findFolder(id)
    const choice = await dialog.showOpenDialog(window, {
      title: 'Connect a folder', buttonLabel: 'Connect', properties: ['openDirectory']
    })
    if (choice.canceled) return null
    const connection = await files.connect(choice.filePaths[0])
    return store.change('folder.connection', {
      id, tabId: original.tabId, connection, expected: original.folder.connection
    })
  })
  handle('resources:disconnect', ({ id }) => {
    const { tabId, folder } = findFolder(id)
    return store.change('folder.connection', { id, tabId, connection: null, expected: folder.connection })
  })
  handle('resources:list', ({ id, parts }) => files.list(findFolder(id).folder.connection, parts))
  handle('resources:watch', async ({ id }) => {
    stopWatching()
    if (!id) return false
    const generation = watchGeneration
    const { connection } = findFolder(id).folder
    if (!connection) return false
    const subscription = await files.watchFolder(connection, watching => {
      if (generation === watchGeneration && window && !window.isDestroyed()) {
        window.webContents.send('resources:changed', { id, watching })
      }
    })
    if (generation !== watchGeneration) subscription.close()
    else watch = subscription
    return generation === watchGeneration
  })
  handle('resources:open', async ({ id, parts }) => {
    const { connection } = findFolder(id).folder
    const { file } = await files.resolveFile(connection, parts)
    matchesConnection(id, connection)
    const extension = path.extname(file).toLowerCase()
    const documents = [
      '.pdf', '.txt', '.text', '.md', '.rtf', '.csv', '.tsv', '.doc', '.docx', '.odt', '.pages',
      '.xls', '.xlsx', '.ods', '.numbers', '.ppt', '.pptx', '.odp', '.key', '.epub',
      '.png', '.jpg', '.jpeg', '.gif', '.tif', '.tiff', '.webp', '.heic',
      '.mp3', '.m4a', '.wav', '.mp4', '.mov', '.mkv'
    ]
    if (!documents.includes(extension)) throw new Error('Open this file type directly from your system file browser.')
    const error = await shell.openPath(file)
    if (error) throw new Error('The system could not open this document. Check its default app and folder access.')
    return store.change('recent.add', { folderId: id, parts, expected: connection })
  })
  handle('resources:pdf', async ({ id, parts }) => {
    const { connection } = findFolder(id).folder
    const bytes = await files.readPDF(connection, parts)
    matchesConnection(id, connection)
    return bytes
  })
  handle('resources:remember', async ({ id, parts }) => {
    const { connection } = findFolder(id).folder
    await files.resolveFile(connection, parts)
    return store.change('recent.add', { folderId: id, parts, expected: connection })
  })
  handle('resources:clear', () => store.change('recent.clear'))
  handle('configuration:export', async () => {
    const choice = await dialog.showSaveDialog(window, {
      title: 'Export Scholar configuration', defaultPath: 'Scholar Configuration.json',
      filters: [{ name: 'Scholar Configuration', extensions: ['json'] }]
    })
    if (choice.canceled) return false
    if (path.extname(choice.filePath).toLowerCase() !== '.json') throw new Error('Choose a .json file.')
    const protectedDirectory = await fs.realpath(app.getPath('userData'))
    const targetDirectory = await fs.realpath(path.dirname(choice.filePath))
    const relative = path.relative(protectedDirectory, targetDirectory)
    if (!relative || (!path.isAbsolute(relative) && !relative.startsWith('..' + path.sep) && relative !== '..')) {
      throw new Error('Export the configuration outside the Scholar data folder.')
    }
    const contents = JSON.stringify(portable(store.snapshot()), null, 2)
    if (Buffer.byteLength(contents) > configLimit) throw new Error('This workspace is too large to share as one configuration.')
    await atomicWrite(choice.filePath, contents)
    return true
  })
  handle('configuration:preview', async () => {
    stagedConfig = undefined
    const choice = await dialog.showOpenDialog(window, {
      title: 'Import Scholar configuration', properties: ['openFile'],
      filters: [{ name: 'Scholar Configuration', extensions: ['json'] }]
    })
    if (choice.canceled) return null
    const handle = await fs.open(choice.filePaths[0], 'r')
    try {
      const stat = await handle.stat()
      if (!stat.isFile() || stat.size > configLimit) throw new Error('Choose a Scholar configuration under 2 MB.')
      const bytes = Buffer.alloc(stat.size + 1)
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0)
      if (bytesRead !== stat.size) throw new Error('The configuration changed while opening. Try again.')
      try {
        stagedConfig = readPortable(JSON.parse(bytes.toString('utf8', 0, bytesRead)))
      } catch (error) {
        if (error instanceof SyntaxError) throw new Error('This file does not contain valid JSON.')
        throw error
      }
      return stagedConfig
    } finally {
      await handle.close()
    }
  })
  handle('configuration:import', async ({ appearance }) => {
    if (!stagedConfig) throw new Error('Choose a configuration to preview first.')
    const config = stagedConfig
    stagedConfig = undefined
    const next = await store.change('config.import', { config, appearance })
    themed(next)
    return next
  })
}

function windowsMaterial() {
  if (process.platform !== 'win32') return false
  return Number(os.release().split('.')[2]) >= 22621
}

function createWindow() {
  const mac = process.platform === 'darwin'
  const backdrop = mac || windowsMaterial()
  window = new BrowserWindow({
    title: name, width: 1320, height: 850, minWidth: 760, minHeight: 560, show: false,
    backgroundColor: backdrop ? '#00000000' : startupTheme().tokens.canvas,
    icon: appIcon,
    ...(mac ? { titleBarStyle: 'hiddenInset', vibrancy: 'under-window', visualEffectState: 'active' } : {}),
    ...(windowsMaterial() ? { backgroundMaterial: 'mica' } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true,
      nodeIntegration: false, webSecurity: true, spellcheck: false
    }
  })
  const contents = window.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-frame-navigate', event => event.preventDefault())
  contents.on('will-attach-webview', event => event.preventDefault())
  contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  contents.session.setPermissionCheckHandler(() => false)
  window.once('ready-to-show', () => window?.show())
  window.once('closed', () => {
    stopWatching()
    stagedConfig = undefined
    window = undefined
  })
  window.loadURL(origin + '/')
}

function installMenu() {
  const send = route => () => window?.webContents.send('menu:navigate', route)
  const mac = process.platform === 'darwin'
  const preferences = { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: send('settings') }
  const about = { label: 'About Scholar', click: send('about') }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: name, submenu: [about, preferences, { type: 'separator' }, { role: 'quit' }] }] : []),
    { label: 'File', submenu: [
      { label: 'New Homework…', accelerator: 'CmdOrCtrl+N', click: send('new-homework') },
      ...(!mac ? [preferences, { role: 'quit' }] : [{ role: 'close' }])
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [
      { label: 'Home', accelerator: 'CmdOrCtrl+1', click: send('home') },
      { label: 'Homework', accelerator: 'CmdOrCtrl+2', click: send('homework') },
      { label: 'Subjects', accelerator: 'CmdOrCtrl+3', click: send('subjects') },
      { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }
    ] },
    { role: 'windowMenu' },
    ...(!mac ? [{ label: 'Help', submenu: [about] }] : [])
  ]))
}

async function bootstrap() {
  if (testProfile) {
    const temp = realpathSync(os.tmpdir())
    const profile = realpathSync(testProfile)
    if (path.dirname(profile) !== temp || !path.basename(profile).startsWith('scholar-e2e-')) {
      throw new Error('Invalid Scholar test profile directory.')
    }
    app.setPath('userData', profile)
  } else {
    app.setPath('userData', path.join(app.getPath('appData'), manifest.scholarAppId))
  }
  app.setPath('sessionData', path.join(app.getPath('userData'), 'Chromium'))
  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return
  }
  await app.whenReady()
  // Use the original Scholar Clear Dark artwork for a fixed Dock icon.
  app.dock?.setIcon(path.join(app.getAppPath(), 'assets', 'scholar-dock.png'))
  store = await openStore(app.getPath('userData'))
  protocol.handle('scholar', asset)
  themed(store.snapshot())
  installHandlers()
  installMenu()
  createWindow()
  app.on('activate', () => { if (!window) createWindow() })
  app.on('second-instance', () => {
    if (!window) return
    if (window.isMinimized()) window.restore()
    window.focus()
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
  app.on('before-quit', event => {
    const operation = workspaceReset.operation ?? appearanceWrite
    if (!operation) return
    event.preventDefault()
    void operation.catch(() => {}).then(() => app.quit())
  })
}

bootstrap().catch(error => {
  dialog.showErrorBox(name, error.message)
  app.exit(1)
})
