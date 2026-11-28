const { dialog } = require('electron')
const fs = require('node:fs/promises')
const path = require('node:path')

const uuid = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const recoveryFile = new RegExp(`^workspace(?:\\.previous|-damaged-${uuid})?\\.json(?:\\.${uuid}\\.tmp)?$`, 'i')

async function eraseWorkspace(directory) {
  const names = await fs.readdir(directory)
  // Keep the current workspace usable if deleting a recovery copy fails.
  for (const name of names) {
    if (name !== 'workspace.json' && recoveryFile.test(name)) {
      await fs.rm(path.join(directory, name), { force: true })
    }
  }
  await fs.rm(path.join(directory, 'workspace.json'), { force: true })
}

function createWorkspaceReset() {
  const requests = new Set()
  let operation

  return {
    get operation() { return operation },
    async track(action) {
      if (operation) throw new Error('Wait for the Scholar reset to finish.')
      const request = Promise.resolve().then(action)
      requests.add(request)
      try {
        return await request
      } finally {
        requests.delete(request)
      }
    },
    reset(window, directory, reopenWorkspace) {
      if (operation) return operation
      const contents = window.webContents
      const session = contents.session
      const performReset = async () => {
        const { response } = await dialog.showMessageBox(window, {
          type: 'warning',
          title: 'Reset Scholar',
          message: 'Reset App to Initial Setup?',
          detail: 'This will permanently erase all locally stored Scholar data, including your subjects, work, notes, history and preferences. Original documents and exported configurations stay in their current locations.',
          buttons: ['Cancel', 'Reset App'],
          defaultId: 0,
          cancelId: 0,
          noLink: true
        })
        if (response !== 1) return false

        await Promise.allSettled(requests)
        await session.clearStorageData()
        await session.clearCache()
        await eraseWorkspace(directory)
        await reopenWorkspace()
        if (!contents.isDestroyed()) {
          contents.setZoomLevel(0)
          contents.reload()
        }
        return true
      }
      operation = performReset().finally(() => { operation = undefined })
      return operation
    }
  }
}

module.exports = { createWorkspaceReset }
