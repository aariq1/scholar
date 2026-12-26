import { reflectFolderColour } from '/ui/folder-colours.mjs'
import { api, app, editor, colorize, dialogError, errorMessage, escape, recentKey, toast } from '/ui/ui.mjs'
import {
  dashboard, folderPage, homeworkPage, homeworkResults, onboarding, resourcesPage, settingsPage, sidebar, tabPage, todosPage
} from '/ui/views.mjs'
import {
  confirmEditor, homeworkEditor, homeworkInfo, importEditor, orgActions, orgEditor, recordEditor, todoEditor
} from '/ui/editors.mjs'
import { documentBrowser, pdfPreview } from '/ui/documents.mjs'
import { localDate } from '/shared/dates.mjs'
import { resolveTheme } from '/shared/themes.mjs'

let state
let environment
let route = { name: 'home' }
const pages = new Map()
const draft = { name: '', tab: '', subject: '', subjects: [], mode: 'system', template: '' }
const filters = { status: 'all', folder: '', query: '' }
let homeworkExpanded = true
const systemTheme = matchMedia('(prefers-color-scheme: dark)')
let dragging
let resizing
let lastClock = ''
let pendingAppearance

const documents = documentBrowser(openDocument)
const showPDF = pdfPreview(
  async (id, parts) => {
    state = await api.remember(id, parts)
    if (route.name === 'home') render()
  },
  async (id, parts) => { state = await api.open(id, parts) }
)
const tabById = id => state.tabs.find(tab => tab.id === id)
const homeworkById = id => state.homework.find(item => item.id === id)
const todoById = id => state.todos.find(item => item.id === id)
const recordById = id => state.records.find(item => item.id === id)

function locateFolder(id) {
  for (const tab of state.tabs) {
    const folder = tab.folders.find(candidate => candidate.id === id)
    if (folder) return { tab, folder }
  }
  return {}
}

function activeAppearance() {
  return pendingAppearance ?? state.appearance
}

function applyTheme(appearance = activeAppearance()) {
  const palette = resolveTheme(appearance, systemTheme.matches)
  const root = document.documentElement
  root.dataset.theme = palette.id
  root.dataset.scheme = palette.scheme
}

function previewAppearance() {
  applyTheme({ ...state.appearance, mode: draft.mode })
}

function syncThemeControls(appearance) {
  applyTheme(appearance)
  for (const radio of app.querySelectorAll('[name="appearance-mode"]')) {
    radio.checked = radio.value === appearance.mode
  }
  for (const card of app.querySelectorAll('[data-theme-option]')) {
    card.setAttribute('aria-pressed', String(card.dataset.themeOption === appearance.theme))
  }
}

async function selectAppearance(changes) {
  const current = activeAppearance()
  const next = { ...current, ...changes }
  if (next.theme === current.theme && next.mode === current.mode) return
  pendingAppearance = next
  syncThemeControls(next)
  try {
    state = await api.change('appearance', next)
  } catch (error) {
    if (pendingAppearance === next) toast(errorMessage(error))
  } finally {
    if (pendingAppearance === next) {
      pendingAppearance = undefined
      syncThemeControls(activeAppearance())
    }
  }
}

function render({ scroll = true, focus = false } = {}) {
  dismissTooltip()
  const mainScroll = scroll ? app.querySelector('.main-scroll')?.scrollTop : 0
  const sideScroll = app.querySelector('.nav-scroll')?.scrollTop
  if (state.onboarded) applyTheme()
  else previewAppearance()
  document.documentElement.style.setProperty('--panel-width', state.dashboard.panelWidth + 'px')
  document.documentElement.dataset.platform = environment.platform
  if (!state.onboarded) {
    app.innerHTML = `<div class="desktop-titlebar" aria-hidden="true"></div>${onboarding(draft)}`
    return
  }
  const { tab, folder } = locateFolder(route.id)
  if ((route.name === 'folder' && !folder) || (route.name === 'tab' && !tabById(route.id))) route = { name: 'home' }
  if (filters.folder && filters.folder !== 'unassigned' && !locateFolder(filters.folder).folder) filters.folder = ''
  const currentFolderPage = pages.get(route.id) ?? 'homework'
  const main = {
    home: () => dashboard(state),
    homework: () => homeworkPage(state, filters),
    tab: () => tabPage(tabById(route.id)),
    folder: () => folderPage(state, folder, tab, currentFolderPage),
    resources: () => resourcesPage(state),
    settings: () => settingsPage(state, activeAppearance(), environment.version),
    todos: () => todosPage(state)
  }[route.name]()
  app.innerHTML = `<div class="desktop-titlebar" aria-hidden="true"></div><div class="layout">${sidebar(state, route, filters.status, homeworkExpanded)}
    <main id="main" class="main-scroll"><div class="main-inner">${main}</div></main></div>`
  colorize(app)
  if (mainScroll) app.querySelector('.main-scroll').scrollTop = mainScroll
  if (sideScroll) app.querySelector('.nav-scroll').scrollTop = sideScroll
  if (focus) app.querySelector('h1')?.focus({ preventScroll: true })
  const showFiles = route.name === 'folder' && ['files', 'papers'].includes(currentFolderPage)
  documents.set(showFiles ? folder : undefined, showFiles ? currentFolderPage : undefined)
}

function navigate(name, id, docPage) {
  if (!state.onboarded) return
  if (name === 'homework' && id) filters.status = id
  if (docPage && id) pages.set(id, docPage)
  route = { name, id }
  render({ scroll: false, focus: true })
}

async function change(type, data, options) {
  state = await api.change(type, data)
  render(options)
}

async function openDocument(id, parts, preview = /\.pdf$/i.test(parts.at(-1))) {
  if (preview) return showPDF(id, parts)
  state = await api.open(id, parts)
  if (route.name === 'home') render()
}

function syncDraft(form) {
  const data = new FormData(form)
  for (const key of ['name', 'tab', 'mode', 'subject', 'template']) draft[key] = data.get(key) ?? ''
}

function appendDraftSubject() {
  const subject = draft.subject.trim()
  if (!subject) return
  if (!draft.subjects.some(existing => existing.toLowerCase() === subject.toLowerCase())) draft.subjects.push(subject)
  draft.subject = ''
}

function choice(action, id, target) {
  switch (action) {
    case 'delete-folder':
      return confirmEditor('Delete ' + (target === 'subjects' ? 'subject?' : 'folder?'),
        'Homework will move to Unassigned. Notes, study tasks, to-dos and folder connections for this workspace will be removed. Your original files stay in place.',
        'folder.delete', { id, tabId: target })
    case 'delete-tab':
      return confirmEditor('Delete tab?',
        'This removes the tab and its workspace folders. Homework will move to Unassigned. Original files stay in place.',
        'tab.delete', { id })
    case 'disconnect-folder':
      return confirmEditor('Disconnect folder?', 'The connection and its recent-file history will be cleared. The original folder stays in place.',
        'folder.disconnect', { id, label: 'Disconnect' })
    case 'clear-recent':
      return confirmEditor('Clear recent documents?', 'Remove the Home history for opened files.', 'recent.clear', { label: 'Clear history' })
    default:
      return confirmEditor('Delete this item?', 'This item will be removed from your workspace.',
        action.replace('delete-', '') + '.delete', { id })
  }
}

async function applyFolderColour(control, colour) {
  const picker = control.closest('.folder-colour-picker')
  const form = picker.closest('form')
  const { id, tabId, color: previous } = Object.fromEntries(new FormData(form))
  reflectFolderColour(picker, colour)
  if (!id) return

  try {
    await change('folder.colour', { id, tabId, color: colour })
  } catch (error) {
    if (picker.querySelector('[name="color"]').value === colour.toUpperCase()) {
      reflectFolderColour(picker, locateFolder(id).folder?.color ?? previous)
    }
    dialogError(error)
  }
}

async function click(event) {
  const element = event.target.closest('button[data-action]')
  if (!element || element.disabled) return
  const { action, target, id, docPage, direction } = element.dataset
  const current = locateFolder(id)
  switch (action) {
    case 'navigate': return navigate(target, id, docPage)
    case 'select-theme': return selectAppearance({ theme: element.dataset.themeOption })
    case 'workspace-reset':
      element.disabled = true
      try {
        await api.resetWorkspace()
      } finally {
        element.disabled = false
      }
      return
    case 'close-editor': return editor.close()
    case 'onboard-add': case 'onboard-remove': case 'onboard-template': {
      syncDraft(element.form)
      if (action === 'onboard-add') appendDraftSubject()
      else if (action === 'onboard-remove') draft.subjects.splice(Number(id), 1)
      else if (draft.subjects.includes(id)) draft.subjects = draft.subjects.filter(name => name !== id)
      else draft.subjects.push(id)
      render()
      if (action === 'onboard-add') app.querySelector('[name="subject"]').focus()
      else if (action === 'onboard-template') {
        [...app.querySelectorAll('[data-action="onboard-template"]')].find(node => node.dataset.id === id)?.focus()
      }
      return
    }
    case 'onboard-skip': return change('onboard', {}, { focus: true })
    case 'folder-colour-default': return applyFolderColour(element, '')
    case 'add-tab': return orgEditor('tab')
    case 'edit-tab': return orgEditor('tab', tabById(id))
    case 'add-folder': return orgEditor('folder', undefined, tabById(id))
    case 'edit-folder': return orgEditor('folder', current.folder, current.tab)
    case 'tab-options': return orgActions('tab', tabById(id), null, state.tabs)
    case 'folder-options': return orgActions('folder', current.folder, current.tab, current.tab.folders)
    case 'toggle-tab': return change('tab.collapse', { id, collapsed: !tabById(id).collapsed })
    case 'toggle-homework-group':
      homeworkExpanded = !homeworkExpanded
      render()
      app.querySelector('[data-action="toggle-homework-group"]')?.focus()
      return
    case 'move-tab': case 'move-folder':
      await change(action === 'move-tab' ? 'tab.move' : 'folder.move', { id, tabId: target, direction: Number(direction) })
      editor.close()
      return
    case 'folder-page':
      pages.set(route.id, id)
      return render()
    case 'new-homework': return homeworkEditor(state, undefined, id)
    case 'edit-homework': return homeworkEditor(state, homeworkById(id))
    case 'homework-info': {
      const item = homeworkById(id)
      const { folder, tab } = locateFolder(item.folderId)
      return homeworkInfo(item, folder, tab?.id === 'subjects')
    }
    case 'toggle-homework': return change('homework.toggle', { id })
    case 'homework-filter':
      filters.status = id
      return render()
    case 'add-record': return recordEditor(undefined, target, id)
    case 'edit-record': {
      const item = recordById(id)
      return recordEditor(item, item.kind, item.folderId)
    }
    case 'toggle-record': return change('record.toggle', { id })
    case 'edit-todo': return todoEditor(todoById(id))
    case 'toggle-todo': return change('todo.toggle', { id })
    case 'delete-folder': case 'delete-tab': case 'delete-homework': case 'delete-todo': case 'delete-record':
    case 'disconnect-folder': case 'clear-recent':
      return choice(action, id, target)
    case 'connect-folder': {
      element.disabled = true
      try {
        const next = await api.connect(id)
        if (next) { state = next; render() }
      } finally {
        element.disabled = false
      }
      return
    }
    case 'file-directory': case 'file-breadcrumb': case 'file-preview': case 'file-open': case 'file-more':
      return documents.act(action, Number(id))
    case 'file-refresh': return documents.refresh()
    case 'open-recent': {
      const entry = state.recent.find(item => recentKey(item) === id)
      if (entry) return openDocument(entry.folderId, entry.parts)
      return
    }
    case 'export-config':
      if (await api.exportConfig()) toast('Configuration exported.')
      return
    case 'import-config': {
      const config = await api.previewConfig()
      if (config) importEditor(config)
      return
    }
  }
}

async function submit(event) {
  const form = event.target
  const action = form.dataset.submit
  if (!action) return
  const submitter = event.submitter
  if (submitter?.disabled || form.dataset.saving) return
  const data = Object.fromEntries(new FormData(form).entries())
  form.dataset.saving = 'true'
  if (submitter) submitter.disabled = true
  try {
    if (action === 'onboard') {
      syncDraft(form)
      appendDraftSubject()
      await change('onboard', { name: draft.name, tab: draft.tab, mode: draft.mode, subjects: draft.subjects }, { focus: true })
    } else if (action === 'config.import') {
      state = await api.importConfig(data.appearance === 'on')
      render()
      toast('Configuration added.')
    } else if (action === 'folder.disconnect' || action === 'recent.clear') {
      state = await (action === 'folder.disconnect' ? api.disconnect(data.id) : api.clearRecents())
      render()
    } else {
      if (action === 'tab.save' || action === 'folder.save') {
        if (data.defaultColor === 'on') data.color = ''
        data.showSubtitle = data.showSubtitle === 'on'
      }
      if (action === 'homework.save') data.completed = data.completed === 'on'
      const addingNewFolder = action === 'folder.save' && !data.id
      await change(action, data)
      if (addingNewFolder && tabById(data.tabId)?.collapsed) await change('tab.collapse', { id: data.tabId, collapsed: false })
      if (action === 'profile') toast('Preferred name saved.')
      if (action === 'todo.save' && !data.id) app.querySelector('.add-todo input')?.focus()
    }
    if (form.closest('dialog')?.open) editor.close()
  } catch (error) {
    dialogError(error)
  } finally {
    delete form.dataset.saving
    if (submitter) submitter.disabled = false
  }
}

function updateResults() {
  const results = app.querySelector('#homework-results')
  if (!results) return
  results.innerHTML = homeworkResults(state, filters)
  colorize(results)
}

async function controlChanged(event) {
  const control = event.target
  if (control.closest('.onboarding-shell') && control.matches('select')) {
    syncDraft(control.form)
    if (control.id === 'education-template') {
      render()
      app.querySelector('#education-template')?.focus()
    } else previewAppearance()
  }
  if (control.name === 'appearance-mode') await selectAppearance({ mode: control.value })
  if (control.id === 'file-sort') documents.sort(control.value)
  if (control.id === 'homework-subject') {
    filters.folder = control.value
    updateResults()
  }
  if (control.name === 'dashboard-section') await change('dashboard', { sections: { [control.value]: control.checked } })
  if (control.matches('[name="folder-colour-swatch"], .folder-custom-colour')) {
    await applyFolderColour(control, control.value)
  } else if (control.matches('#editor input[name="color"][type="color"]')) {
    editor.querySelector('[name="defaultColor"]').checked = false
  }
}

function setWidth(width) {
  const value = Math.round(Math.min(440, Math.max(230, width)))
  document.documentElement.style.setProperty('--panel-width', value + 'px')
  app.querySelector('#dashboard-resizer')?.setAttribute('aria-valuenow', value)
  return value
}

function bind() {
  editor.addEventListener('toggle', event => {
    if (event.target.matches('.folder-colour-picker[open]')) {
      event.target.scrollIntoView({ block: 'end' })
    }
  }, true)
  document.addEventListener('click', event => {
    void click(event).catch(dialogError)
  })
  document.addEventListener('submit', event => {
    if (!event.target.dataset.submit) return
    event.preventDefault()
    void submit(event)
  })
  document.addEventListener('change', event => {
    void controlChanged(event).catch(error => toast(errorMessage(error)))
  })
  document.addEventListener('input', event => {
    if (event.target.id === 'file-search') documents.search(event.target.value)
    if (event.target.id === 'homework-search') { filters.query = event.target.value; updateResults() }
  })
  document.addEventListener('contextmenu', event => {
    const anchor = event.target.closest('.sidebar [data-drag-kind], .sidebar [data-tab-background]')
    if (!anchor) return
    event.preventDefault()
    const { dragId, dragKind } = anchor.dataset
    if (!dragKind) return orgEditor('tab')
    if (dragKind === 'tab') return orgActions('tab', tabById(dragId), null, state.tabs)
    const { folder, tab } = locateFolder(dragId)
    orgActions('folder', folder, tab, tab.folders)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('.onboarding-main [name="subject"]')) {
      event.preventDefault()
      syncDraft(event.target.form)
      appendDraftSubject()
      render()
      app.querySelector('[name="subject"]')?.focus()
    }
    if (event.target.id === 'dashboard-resizer' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const steps = { ArrowLeft: state.dashboard.panelWidth + 12, ArrowRight: state.dashboard.panelWidth - 12, Home: 230, End: 440 }
      const panelWidth = setWidth(steps[event.key])
      void change('dashboard', { panelWidth }).then(() => app.querySelector('#dashboard-resizer')?.focus()).catch(dialogError)
    }
  })
  document.addEventListener('pointerdown', event => {
    if (event.target.id !== 'dashboard-resizer' || event.button !== 0) return
    event.preventDefault()
    event.target.setPointerCapture(event.pointerId)
    event.target.focus()
    resizing = { x: event.clientX, start: state.dashboard.panelWidth, width: state.dashboard.panelWidth }
    document.documentElement.classList.add('resizing')
  })
  document.addEventListener('pointermove', event => {
    if (resizing) resizing.width = setWidth(resizing.start + resizing.x - event.clientX)
  })
  function finishResize(event) {
    if (!resizing) return
    const panelWidth = event.type === 'pointercancel' ? resizing.start : resizing.width
    resizing = undefined
    document.documentElement.classList.remove('resizing')
    void change('dashboard', { panelWidth }).catch(dialogError)
  }
  document.addEventListener('pointerup', finishResize)
  document.addEventListener('pointercancel', finishResize)
  document.addEventListener('dblclick', event => {
    if (event.target.id === 'dashboard-resizer') void change('dashboard', { panelWidth: 310 }).catch(dialogError)
  })

  document.addEventListener('dragstart', event => {
    const row = event.target.closest('[data-drag-kind]')
    if (!row || (!row.draggable && !event.target.closest('.drag-handle'))) return
    dragging = row.dataset
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', 'Scholar workspace item')
    row.classList.add('dragging')
  })
  function validTarget(event) {
    const row = event.target.closest('[data-drag-kind]')
    return dragging && row && row.dataset.dragId !== dragging.dragId &&
      row.dataset.dragKind === dragging.dragKind && row.dataset.dragTab === dragging.dragTab ? row : null
  }
  function clearDragTargets() {
    for (const row of app.querySelectorAll('.drop-target, .dragging')) row.classList.remove('drop-target', 'dragging')
  }
  document.addEventListener('dragover', event => {
    const row = validTarget(event)
    if (!row) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    for (const previous of app.querySelectorAll('.drop-target')) {
      if (previous !== row) previous.classList.remove('drop-target')
    }
    row.classList.add('drop-target')
  })
  document.addEventListener('dragleave', event => {
    const row = event.target.closest('.drop-target')
    if (row && !row.contains(event.relatedTarget)) row.classList.remove('drop-target')
  })
  document.addEventListener('drop', event => {
    const row = validTarget(event)
    if (!row) return
    event.preventDefault()
    const type = dragging.dragKind + '.move'
    const data = { id: dragging.dragId, target: row.dataset.dragId, tabId: dragging.dragTab }
    dragging = undefined
    clearDragTargets()
    void change(type, data).catch(dialogError)
  })
  document.addEventListener('dragend', () => { dragging = undefined; clearDragTargets() })
}

function checkClock() {
  const now = new Date()
  const clock = `${localDate(now)} ${now.getHours()} ${now.getTimezoneOffset()}`
  if (clock !== lastClock) {
    lastClock = clock
    if (state.onboarded && ['home', 'homework'].includes(route.name)) render()
  }
}

const tooltip = document.querySelector('#tooltip')
let tooltipTimer

function dismissTooltip() {
  clearTimeout(tooltipTimer)
  if (tooltip.matches(':popover-open')) tooltip.hidePopover()
}

function bindTooltips() {
  function openFor(event) {
    const anchor = event.target.closest('[data-tooltip]')
    if (!anchor || anchor.contains(event.relatedTarget)) return
    if (event.type === 'focusin' && !event.target.matches(':focus-visible')) return
    dismissTooltip()
    tooltipTimer = setTimeout(() => {
      if (!anchor.isConnected || !anchor.getClientRects().length) return
      tooltip.textContent = anchor.dataset.tooltip
      tooltip.showPopover()
      const bounds = anchor.getBoundingClientRect()
      const { width, height } = tooltip.getBoundingClientRect()
      const left = Math.max(8, Math.min(bounds.left + (bounds.width - width) / 2, innerWidth - width - 8))
      const top = bounds.bottom + height + 8 < innerHeight ? bounds.bottom + 6 : Math.max(8, bounds.top - height - 6)
      tooltip.style.left = left + 'px'
      tooltip.style.top = top + 'px'
    }, event.type === 'focusin' ? 250 : 500)
  }

  function closeFor(event) {
    const anchor = event.target.closest('[data-tooltip]')
    if (anchor && !anchor.contains(event.relatedTarget)) dismissTooltip()
  }

  document.addEventListener('pointerover', openFor)
  document.addEventListener('focusin', openFor)
  document.addEventListener('pointerout', closeFor)
  document.addEventListener('focusout', closeFor)
  document.addEventListener('pointerdown', dismissTooltip)
  document.addEventListener('scroll', dismissTooltip, true)
  document.addEventListener('keydown', event => { if (event.key === 'Escape') dismissTooltip() })
  window.addEventListener('blur', dismissTooltip)
  window.addEventListener('resize', dismissTooltip)
}

async function start() {
  bindTooltips()
  environment = await api.load()
  state = environment.state
  draft.mode = state.appearance.mode
  bind()
  render()
  if (environment.notice) toast(environment.notice)
  api.onFolderChange(id => documents.changed(id))
  api.onNavigate(name => {
    if (!state.onboarded || editor.open || document.querySelector('#preview').open) return
    if (name === 'new-homework') return homeworkEditor(state)
    if (name === 'subjects') return navigate('tab', 'subjects')
    if (name === 'about') {
      navigate('settings')
      document.querySelector('#about')?.scrollIntoView({ block: 'end' })
      return
    }
    navigate(name)
  })
  systemTheme.addEventListener('change', () => state.onboarded ? applyTheme() : previewAppearance())
  const now = new Date()
  lastClock = `${localDate(now)} ${now.getHours()} ${now.getTimezoneOffset()}`
  window.addEventListener('focus', checkClock)
  setInterval(checkClock, 30_000)
}

start().catch(error => {
  app.innerHTML = `<main class="startup-error"><h1>Scholar couldn’t start</h1><p>${escape(errorMessage(error))}</p></main>`
})
