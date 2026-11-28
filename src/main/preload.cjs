const { contextBridge, ipcRenderer } = require('electron')

function subscribe(channel, callback) {
  const listener = (_event, value) => callback(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

contextBridge.exposeInMainWorld('scholar', {
  load: () => ipcRenderer.invoke('workspace:load'),
  resetWorkspace: () => ipcRenderer.invoke('workspace:reset'),
  change: (type, data = {}) => ipcRenderer.invoke('workspace:change', { type, data }),
  connect: id => ipcRenderer.invoke('resources:connect', { id }),
  disconnect: id => ipcRenderer.invoke('resources:disconnect', { id }),
  list: (id, parts) => ipcRenderer.invoke('resources:list', { id, parts }),
  watch: id => ipcRenderer.invoke('resources:watch', { id }),
  open: (id, parts) => ipcRenderer.invoke('resources:open', { id, parts }),
  pdf: (id, parts) => ipcRenderer.invoke('resources:pdf', { id, parts }),
  remember: (id, parts) => ipcRenderer.invoke('resources:remember', { id, parts }),
  clearRecents: () => ipcRenderer.invoke('resources:clear'),
  exportConfig: () => ipcRenderer.invoke('configuration:export'),
  previewConfig: () => ipcRenderer.invoke('configuration:preview'),
  importConfig: appearance => ipcRenderer.invoke('configuration:import', { appearance }),
  onFolderChange: callback => subscribe('resources:changed', callback),
  onNavigate: callback => subscribe('menu:navigate', callback)
})
