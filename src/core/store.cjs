const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { initialState, validate, update } = require('./model.cjs')

async function atomicWrite(file, contents) {
  const tmp = `${file}.${randomUUID()}.tmp`
  try {
    const handle = await fs.open(tmp, 'wx', 0o600)
    try {
      await handle.writeFile(contents, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(tmp, file)
  } finally {
    await fs.rm(tmp, { force: true }).catch(() => {})
  }
}

async function read(file) {
  try {
    const raw = await fs.readFile(file, 'utf8')
    try {
      return { raw, state: validate(JSON.parse(raw)) }
    } catch (error) {
      if (error.message.includes('newer Scholar')) throw error
      return { raw, state: null }
    }
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function openStore(directory) {
  await fs.mkdir(directory, { recursive: true, mode: 0o700 })
  const file = path.join(directory, 'workspace.json')
  const backup = path.join(directory, 'workspace.previous.json')
  const primary = await read(file)
  let notice = ''
  let state = primary?.state
  if (!state) {
    const previous = await read(backup)
    if (previous?.state) {
      if (primary) await atomicWrite(path.join(directory, `workspace-damaged-${randomUUID()}.json`), primary.raw)
      await atomicWrite(file, previous.raw)
      state = previous.state
      notice = 'Scholar recovered the previous saved version of your workspace.'
    } else if (primary || previous) {
      throw new Error('Scholar could not read a saved workspace. The original files are available for recovery.')
    } else {
      state = initialState()
    }
  }

  let queue = Promise.resolve()
  let hasPrimary = Boolean(primary || notice)
  return {
    notice,
    snapshot: () => structuredClone(state),
    read: select => structuredClone(select(state)),
    change(type, data) {
      const write = queue.then(async () => {
        const draft = structuredClone(state)
        update(draft, type, data)
        const next = validate(draft)
        if (hasPrimary) await atomicWrite(backup, JSON.stringify(state, null, 2))
        await atomicWrite(file, JSON.stringify(next, null, 2))
        hasPrimary = true
        state = next
        return structuredClone(state)
      })
      queue = write.catch(() => {})
      return write
    }
  }
}

module.exports = { openStore, atomicWrite }
