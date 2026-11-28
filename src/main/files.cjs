const fs = require('node:fs/promises')
const { watch, constants } = require('node:fs')
const path = require('node:path')
const { fileParts } = require('../core/model.cjs')
const { isPastPapers } = require('../shared/file-names.mjs')
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

async function connect(directory) {
  const resolved = await fs.realpath(directory)
  const stat = await fs.lstat(resolved, { bigint: true })
  if (!stat.isDirectory()) throw new Error('Choose a folder.')
  return { path: resolved, dev: String(stat.dev), ino: String(stat.ino) }
}

async function rootFor(grant) {
  if (!grant) throw new Error('Connect a folder to browse its files.')
  let current
  try {
    current = await connect(grant.path)
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code)) {
      throw new Error('The connected folder is unavailable. Check its location or reconnect it.')
    }
    throw error
  }
  if (current.path !== grant.path || current.dev !== grant.dev || current.ino !== grant.ino) {
    throw new Error('The connected folder has changed location or identity. Reconnect it to continue.')
  }
  return current.path
}

async function resolve(grant, parts) {
  const names = fileParts(parts)
  const root = await rootFor(grant)
  let file = root
  let stat
  for (const name of names) {
    file = path.join(file, name)
    stat = await fs.lstat(file)
    if (stat.isSymbolicLink() || (!stat.isFile() && !stat.isDirectory())) {
      throw new Error('This entry is outside the supported files in the connected folder.')
    }
  }
  const real = await fs.realpath(file)
  const relative = path.relative(root, real)
  if (path.isAbsolute(relative) || relative === '..' || relative.startsWith(`..${path.sep}`)) {
    throw new Error('This entry is outside the connected folder.')
  }
  return { file: real, stat }
}

async function resolveFile(grant, parts) {
  const result = await resolve(grant, parts)
  if (!result.stat?.isFile()) throw new Error('This entry is not a document.')
  return result
}

async function list(grant, parts) {
  const { file, stat } = await resolve(grant, parts)
  if (stat && !stat.isDirectory()) throw new Error('This folder is no longer available.')
  const entries = await fs.readdir(file, { withFileTypes: true })
  const visible = entries.filter(entry => !entry.name.startsWith('.') && (entry.isFile() || entry.isDirectory()))
  const entriesWithStats = []
  for (let index = 0; index < visible.length; index += 40) {
    const batch = await Promise.all(visible.slice(index, index + 40).map(async entry => {
      const entryParts = [...parts, entry.name]
      const metadata = await fs.lstat(path.join(file, entry.name)).catch(error => {
        if (['ENOENT', 'EACCES', 'EPERM'].includes(error.code)) return null
        throw error
      })
      if (!metadata || (!metadata.isFile() && !metadata.isDirectory())) return null
      const directory = metadata.isDirectory()
      return { name: entry.name, parts: entryParts, directory, size: directory ? null : metadata.size, modified: metadata.mtimeMs }
    }))
    entriesWithStats.push(...batch.filter(Boolean))
  }
  entriesWithStats.sort((a, b) => Number(b.directory) - Number(a.directory) || collator.compare(a.name, b.name))
  return entriesWithStats
}

function pastPapers(entries) {
  return entries.filter(isPastPapers)
}

async function watchFolder(grant, notify) {
  const root = await rootFor(grant)
  let timer
  function changed() {
    clearTimeout(timer)
    timer = setTimeout(() => notify(true), 140)
    timer.unref()
  }
  const tree = watch(root, { recursive: true, persistent: false }, changed)
  tree.on('error', () => {
    clearTimeout(timer)
    notify(false)
  })
  let parent
  try {
    const parentPath = path.dirname(root)
    if (parentPath !== root) {
      parent = watch(parentPath, { persistent: false }, (_event, name) => {
        if (!name || name.toLowerCase() === path.basename(root).toLowerCase()) changed()
      })
      parent.on('error', changed)
    }
  } catch {
    // The selected folder can be readable when its parent is inaccessible.
  }
  return {
    close() {
      clearTimeout(timer)
      tree.close()
      parent?.close()
    }
  }
}

async function readPDF(grant, parts) {
  if (path.extname(parts.at(-1) ?? '').toLowerCase() !== '.pdf') throw new Error('Choose a PDF document.')
  const { file, stat } = await resolveFile(grant, parts)
  const limit = 60 * 1024 * 1024
  if (stat.size > limit) throw new Error('This PDF is too large to preview. Open it in your PDF app.')
  const handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const actual = await handle.stat()
    if (!actual.isFile() || actual.dev !== stat.dev || actual.ino !== stat.ino || actual.size > limit) {
      throw new Error('The PDF changed while opening. Try again.')
    }
    const bytes = Buffer.alloc(actual.size)
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0)
    if (bytesRead !== actual.size) throw new Error('The PDF changed while opening. Try again.')
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  } finally {
    await handle.close()
  }
}

module.exports = { connect, list, resolveFile, watchFolder, pastPapers, readPDF }
