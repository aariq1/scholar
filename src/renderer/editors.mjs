import { bindDueCalendar, dueDateField } from '/ui/due-calendar.mjs'
import { folderColourPicker } from '/ui/folder-colours.mjs'
import { localDate } from '/shared/dates.mjs'
import { allFolders, button, checked, dateLabel, defaultFolderColour, editor, escape, icon, itemIcons, selected, showEditor } from '/ui/ui.mjs'

function input(label, name, value = '', { max = 80, type = 'text', required = false, autofocus = false } = {}) {
  return `<label>${escape(label)}<input name="${name}" type="${type}" maxlength="${max}" value="${escape(value)}"
    ${required ? 'required' : ''} ${autofocus ? 'autofocus' : ''}></label>`
}

function description(label, value = '', max = 1200) {
  return `<label>${label}<textarea name="description" maxlength="${max}" rows="3">${escape(value)}</textarea></label>`
}

function options(entries, value) {
  return entries.map(([id, name]) => `<option value="${escape(id)}" ${selected(id, value)}>${escape(name)}</option>`).join('')
}

export function orgEditor(kind, item, tab) {
  const label = kind === 'tab' ? 'tab' : tab.id === 'subjects' ? 'subject' : 'folder'
  const currentIcon = item?.icon ?? (kind === 'tab' ? 'layers' : 'folder')
  const color = item?.color || defaultFolderColour(item, 0)
  const palette = `<fieldset class="icon-picker"><legend>Icon</legend>${itemIcons.map(name =>
    `<label data-tooltip="${name}"><input type="radio" name="icon" value="${name}" aria-label="${name}" ${checked(name === currentIcon)}>${icon(name)}</label>`
  ).join('')}</fieldset>`
  const colourControl = kind === 'folder' ? folderColourPicker(item, tab) :
    `<div class="color-picker"><label>Accent colour<input name="color" type="color" value="${color}"></label>
  <label class="check-label"><input type="checkbox" name="defaultColor" ${checked(!item?.color)}> Use default colour</label></div>`
  const subheading = kind === 'tab' ? '' : `<div class="form-split">${input('Subheading', 'subtitle', item?.subtitle, { max: 100 })}
    <label class="check-label"><input type="checkbox" name="showSubtitle" ${checked(item?.showSubtitle ?? true)}> Show subheading</label></div>`
  showEditor(`${item ? 'Edit' : 'Add'} ${label}`,
    `<input type="hidden" name="id" value="${escape(item?.id)}">
    ${tab ? `<input type="hidden" name="tabId" value="${escape(tab.id)}">` : ''}
    ${input('Name', 'name', item?.name, { required: true, autofocus: true })}${subheading}
    ${description('Description', item?.description)}${palette}${colourControl}`,
    { action: kind + '.save', submit: 'Save ' + label })
}

export function orgActions(kind, item, tab, list) {
  const isTab = kind === 'tab'
  const isSubject = tab?.id === 'subjects'
  const label = isTab ? 'tab' : isSubject ? 'subject' : 'folder'
  const position = list.indexOf(item)
  const opts = { id: item.id, target: tab?.id }
  const add = isTab ? button(item.id === 'subjects' ? 'Add subject' : 'Add folder', 'add-folder', {
    id: item.id, icon: 'plus', className: 'action-row'
  }) + button('Add tab', 'add-tab', { icon: 'plus', className: 'action-row' }) : ''
  showEditor(item.name, `<div class="action-list">
    ${button('Edit ' + label, 'edit-' + kind, { ...opts, icon: 'edit', className: 'action-row' })}
    ${button('Move up', 'move-' + kind, { ...opts, className: 'action-row', disabled: position === 0, data: 'data-direction="-1"' })}
    ${button('Move down', 'move-' + kind, { ...opts, className: 'action-row', disabled: position === list.length - 1, data: 'data-direction="1"' })}
    ${add}
    ${item.id !== 'subjects' ? button('Delete ' + label, 'delete-' + kind, { ...opts, className: 'action-row destructive-text' }) : ''}
    </div>`)
}

export function homeworkEditor(state, item, folderId) {
  const entries = [['', 'Unassigned'], ...allFolders(state).map(folder => [
    folder.id, folder.tabId === 'subjects' ? folder.name : `${folder.name} · ${folder.tabName}`
  ])]
  showEditor(item ? 'Edit homework' : 'New homework', `
    <input type="hidden" name="id" value="${escape(item?.id)}">
    <input class="assignment-title" name="title" aria-label="Title" placeholder="Assignment title"
      maxlength="240" value="${escape(item?.title)}" required autofocus>
    <div class="homework-fields">
      <label>Subject<select name="folderId" aria-label="Subject">${options(entries, item?.folderId ?? folderId ?? '')}</select></label>
      ${dueDateField(item?.due ?? localDate())}
      <label>Priority<select name="priority">${options([['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], item?.priority ?? 'medium')}</select></label>
    </div>
    ${description('Description', item?.description, 6000)}
    <label class="check-label"><input type="checkbox" name="completed" ${checked(item?.completedAt)}> Completed</label>
    ${item ? button('Delete homework', 'delete-homework', { id: item.id, className: 'text-button destructive-text' }) : ''}`,
    { action: 'homework.save', submit: item ? 'Save homework' : 'Add Homework' })
  bindDueCalendar(editor.querySelector('.due-field'))
}

export function homeworkInfo(item, folder, isSubject) {
  showEditor(item.title, `<div class="homework-info"><div class="info-meta">
    <span>${icon(isSubject ? 'folder-solid' : 'folder')}${escape(folder?.name ?? 'Unassigned')}</span><span>${icon('calendar')}${dateLabel(item.due)}</span>
    <span class="priority ${item.priority}">${escape(item.priority)} priority</span></div>
    <div class="formatted">${escape(item.description || 'No details were added to this homework.')}</div></div>
    ${button('Edit homework', 'edit-homework', { id: item.id, icon: 'edit', className: 'secondary' })}`)
}

const recordNames = { study: 'study task', todo: 'to-do', note: 'note' }
export function recordEditor(item, kind, folderId) {
  const name = recordNames[kind]
  showEditor(`${item ? 'Edit' : 'Add'} ${name}`, `
    <input type="hidden" name="id" value="${escape(item?.id)}">
    <input type="hidden" name="kind" value="${kind}">
    <input type="hidden" name="folderId" value="${escape(folderId)}">
    ${input('Title', 'title', item?.title, { max: 240, required: true, autofocus: true })}
    ${kind !== 'note' ? input('Target date', 'due', item?.due, { type: 'date' }) : ''}
    ${description(kind === 'note' ? 'Note' : 'Details', item?.description, 12000)}
    ${item ? button('Delete ' + name, 'delete-record', { id: item.id, className: 'text-button destructive-text' }) : ''}`,
    { action: 'record.save', submit: 'Save ' + name })
}

export function todoEditor(item) {
  showEditor('Edit to-do', `<input type="hidden" name="id" value="${escape(item.id)}">
    ${input('Title', 'title', item.title, { max: 240, required: true, autofocus: true })}`,
    { action: 'todo.save', submit: 'Save to-do' })
}

export function confirmEditor(title, message, action, { id, tabId, label = 'Delete' } = {}) {
  showEditor(title, `<p class="dialog-copy">${escape(message)}</p>
    <input type="hidden" name="id" value="${escape(id)}"><input type="hidden" name="tabId" value="${escape(tabId)}">`,
    { action, submit: label, danger: true })
}

export function importEditor(config) {
  showEditor('Preview configuration', `<p class="dialog-copy">Scholar will add these folders and tabs to your current setup. Connected folders, homework and personal information are kept in your local workspace.</p>
    <div class="import-list">${config.tabs.map(tab => `<div><strong>${escape(tab.name)}</strong>
    ${tab.folders.length ? `<p>${escape(tab.folders.map(folder => folder.name).join(', '))}</p>` : ''}</div>`).join('')}</div>
    <label class="check-label"><input type="checkbox" name="appearance"> Apply appearance and dashboard preferences</label>`,
    { action: 'config.import', submit: 'Add configuration' })
}
