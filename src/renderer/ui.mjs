import { folderAccents } from '/shared/themes.mjs'

export const api = window.scholar
export const app = document.querySelector('#app')
export const editor = document.querySelector('#editor')

export const paths = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  book: '<path d="M12 6a6 6 0 0 0-4-2H3v15h5a6 6 0 0 1 4 2 6 6 0 0 1 4-2h5V4h-5a6 6 0 0 0-4 2zm0 0v15"/>',
  'folder-solid': '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M4 4h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 4v1.5h16V8H4z"/>',
  stack: '<path d="M8 3h8M6 6h12"/><rect x="4" y="9" width="16" height="12" rx="2"/>',
  warning: '<path d="M11 4a1.2 1.2 0 0 1 2 0l8 14a1.4 1.4 0 0 1-1.2 2H4.2A1.4 1.4 0 0 1 3 18zM12 9v4m0 3v.1"/>',
  'status-check': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  flask: '<path d="M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8"/>',
  calculator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h2m4 0h2m-8 4h2m4 0h2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a12 12 0 0 1 0 18m0-18a12 12 0 0 0 0 18"/>',
  pen: '<path d="m3 21 4-1 13-13-3-3L4 17zm12-15 3 3"/>',
  music: '<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zm0 4 9 5 9-5m-18 4 9 5 9-5"/>',
  checklist: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 3h6v4H9zm-1 11 2 2 5-5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
  settings: '<path d="m10 3-.7 2.7-2 .9-2.5-1.1-2 3.5 2 1.8v2.4L2.8 15l2 3.5 2.5-1.1 2 .9L10 21h4l.7-2.7 2-.9 2.5 1.1 2-3.5-2-1.8v-2.4l2-1.8-2-3.5-2.5 1.1-2-.9L14 3z"/><circle cx="12" cy="12" r="2.8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.15"/>',
  edit: '<path d="m3 21 4-1 13-13-3-3L4 17zm12-15 3 3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h2m3 0h2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  file: '<path d="M5 3h9l5 5v13H5zm9 0v5h5M8 13h8m-8 4h6"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m7 1v6H4V6h6"/>',
  link: '<path d="M10 14l4-4m-6 5-1 1a3 3 0 0 0 4 4l4-4a3 3 0 0 0 0-4m1-3 1-1a3 3 0 0 0-4-4L9 8a3 3 0 0 0 0 4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  inbox: '<path d="m3 13 3-8h12l3 8v6H3zm0 0h5l2 3h4l2-3h5"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2"/>',
  grip: '<path d="M9 5h.1m-.1 7h.1M9 19h.1M15 5h.1m-.1 7h.1M15 19h.1"/>'
}
export const itemIcons = ['folder', 'book', 'flask', 'calculator', 'globe', 'pen', 'music', 'code', 'star', 'layers']
// These named subjects retain their original assignments from ScholarCore/Subject.swift.
const subjectAccents = new Map([
  ['english', 'yellow'], ['methods', 'blue'], ['mathematical methods', 'blue'], ['chemistry', 'green'],
  ['biology', 'red'], ['hhd', 'purple'], ['general maths', 'grey'], ['general', 'grey']
])

function folderAccent(item, index) {
  const name = item?.name.toLowerCase().replace(/^\d\s*\/\s*\d\s+|\s+\d\s*\/\s*\d$/g, '')
  return subjectAccents.get(name) ?? folderAccents[index % folderAccents.length]
}

export function defaultFolderColour(item, index) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue('--folder-' + folderAccent(item, index)).trim()
}

export function escape(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

export function icon(name, classes = '') {
  return `<svg class="icon ${classes}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.folder}</svg>`
}

export function button(label, action, options = {}) {
  const { icon: symbol, className = '', id, target, title, disabled = false, pressed, expanded, data = '' } = options
  return `<button type="button" class="${className}" data-action="${action}"${id ? ` data-id="${escape(id)}"` : ''}
    ${target ? `data-target="${escape(target)}"` : ''} ${title ? `data-tooltip="${escape(title)}"` : ''}
    ${pressed !== undefined ? `aria-pressed="${pressed}"` : ''} ${expanded !== undefined ? `aria-expanded="${expanded}"` : ''}
    ${disabled ? 'disabled' : ''} ${data}>
    ${symbol ? icon(symbol) : ''}<span>${escape(label)}</span></button>`
}

export function iconButton(label, action, symbol, options = {}) {
  return button(label, action, { ...options, icon: symbol, title: label, className: 'icon-button ' + (options.className ?? '') })
}

export function badge(item, index = 0, extra = '') {
  return `<span class="item-icon ${extra}" data-folder-accent="${folderAccent(item, index)}"${item.color ? ` data-color="${escape(item.color)}"` : ''}>${icon(item.icon)}</span>`
}

export function empty(symbol, title, message, action = '') {
  return `<div class="empty"><div class="empty-icon">${icon(symbol)}</div><div><strong>${escape(title)}</strong>
    ${message ? `<p>${escape(message)}</p>` : ''}${action}</div></div>`
}

export function pageHeader(title, subtitle = '', action = '', image = '') {
  return `<header class="page-header"><div class="page-heading">${image}<div><h1 tabindex="-1">${escape(title)}</h1>
    ${subtitle ? `<p>${escape(subtitle)}</p>` : ''}</div></div>${action}</header>`
}

export function checked(value) { return value ? 'checked' : '' }
export function selected(a, b) { return a === b ? 'selected' : '' }

export function colorize(root = document) {
  for (const swatch of root.querySelectorAll('[data-color]')) {
    const color = swatch.dataset.color
    if (/^#[a-f0-9]{6}$/i.test(color)) swatch.style.setProperty('--item-color', color)
  }
}

export function allFolders(state) {
  return state.tabs.flatMap(tab => tab.folders.map((folder, folderIndex) => ({ ...folder, folderIndex, tabId: tab.id, tabName: tab.name })))
}

export function dateLabel(value) {
  if (!value) return 'No due date'
  return new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(value + 'T12:00:00'))
}

export function recentKey(entry) {
  return JSON.stringify([entry.folderId, entry.parts])
}

export function errorMessage(error) {
  return error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

let toastTimer
export function toast(message) {
  const notice = document.querySelector('#notice')
  notice.textContent = message
  notice.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { notice.hidden = true }, 4800)
}

export function showEditor(title, body, { action, submit, danger = false, wide = false } = {}) {
  if (editor.open) editor.close()
  editor.classList.toggle('wide', wide)
  editor.innerHTML = `<form id="editor-form" data-submit="${action ?? ''}">
    <div class="dialog-heading"><h2 id="dialog-title">${escape(title)}</h2>
    ${action === 'homework.save' ? '' : iconButton('Close', 'close-editor', 'close')}</div>
    <div class="dialog-body">${body}<p class="inline-error" role="alert" hidden></p></div>
    ${submit ? `<div class="dialog-footer">${button('Cancel', 'close-editor', { className: 'secondary' })}
    <button type="submit" class="${danger ? 'danger' : 'primary'}">${escape(submit)}</button></div>` : ''}</form>`
  if (action === 'homework.save') {
    const titleInput = editor.querySelector('[name="title"]')
    const saveButton = editor.querySelector('[type="submit"]')
    const updateSave = () => { saveButton.disabled = !titleInput.value.trim() }
    titleInput.addEventListener('input', updateSave)
    updateSave()
  }
  colorize(editor)
  editor.showModal()
}

export function dialogError(error) {
  const target = editor.querySelector('.inline-error')
  if (!target || !editor.open) return toast(errorMessage(error))
  target.hidden = false
  target.textContent = errorMessage(error)
}
