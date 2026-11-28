const { randomUUID } = require('node:crypto')
const path = require('node:path')
const { localDate, greeting, homeworkBuckets } = require('../shared/dates.mjs')

const version = 1
const { themeIds, appearanceModes } = require('../shared/themes.mjs')
const icons = ['book', 'folder', 'flask', 'calculator', 'globe', 'pen', 'music', 'code', 'star', 'layers']
const priorities = ['low', 'medium', 'high']
const sections = ['subjects', 'today', 'upcoming', 'summary', 'recent']
const recordKinds = ['study', 'todo', 'note']

function requireThat(value, message) {
  if (!value) throw new Error(message)
}

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
}

function text(value, label, max, required = false) {
  requireThat(typeof value === 'string', `Enter a valid ${label}.`)
  const result = value.trim()
  requireThat(result.length <= max && (!required || result.length > 0), `Enter a ${label} of ${required ? '1 to ' : 'up to '}${max} characters.`)
  return result
}

function oneOf(value, values, label) {
  requireThat(values.includes(value), `Invalid ${label}.`)
  return value
}

function number(value, min, max, label) {
  requireThat(Number.isInteger(value) && value >= min && value <= max, `Invalid ${label}.`)
  return value
}

function boolean(value, label) {
  requireThat(typeof value === 'boolean', `Invalid ${label}.`)
  return value
}

function collection(value, max, label) {
  requireThat(Array.isArray(value) && value.length <= max, `Invalid ${label}.`)
  return value
}

function id(value) {
  requireThat(typeof value === 'string' && /^[a-z0-9-]{1,64}$/i.test(value), 'Invalid record identifier.')
  return value
}

function allDay(value) {
  if (value === '') return value
  requireThat(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'Enter a valid due date.')
  const parsed = new Date(`${value}T00:00:00Z`)
  requireThat(Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value, 'Enter a valid due date.')
  return value
}

function timestamp(value) {
  requireThat(typeof value === 'string' && Number.isFinite(Date.parse(value)), 'Invalid record timestamp.')
  return value
}

function appearance(value) {
  requireThat(object(value), 'Invalid appearance.')
  const { theme, mode } = value
  if (mode === undefined) {
    // Earlier workspaces and configuration exports stored the mode and palette in one field.
    if (appearanceModes.includes(theme)) return { theme: 'classic', mode: theme }
    if (['midnight', 'obsidian', 'ocean', 'nord'].includes(theme)) return { theme: 'classic', mode: 'dark' }
    if (['arctic', 'sage', 'lavender', 'sunset'].includes(theme)) return { theme: 'classic', mode: 'light' }
    if (theme === 'rose' || theme === 'monochrome') return { theme, mode: 'light' }
  }
  return {
    theme: oneOf(theme, themeIds, 'theme'),
    mode: oneOf(mode, appearanceModes, 'appearance mode')
  }
}

function display(value) {
  requireThat(object(value) && object(value.sections), 'Invalid dashboard setup.')
  return {
    panelWidth: number(value.panelWidth, 230, 440, 'panel width'),
    sections: Object.fromEntries(sections.map(key => [key, boolean(value.sections[key], 'section visibility')]))
  }
}

function accentColour(color) {
  requireThat(typeof color === 'string' && (color === '' || /^#[a-f\d]{6}$/i.test(color)), 'Choose a valid colour.')
  return color
}

function style(data, fallback) {
  return {
    name: text(data.name, 'name', 80, true),
    description: text(data.description ?? '', 'description', 1200),
    icon: oneOf(data.icon ?? fallback, icons, 'icon'),
    color: accentColour(data.color ?? '')
  }
}

function grant(value) {
  if (value === null) return null
  requireThat(object(value) && typeof value.path === 'string' && value.path.length <= 4096 &&
    path.isAbsolute(value.path) && !value.path.includes('\0') &&
    typeof value.dev === 'string' && /^\d+$/.test(value.dev) &&
    typeof value.ino === 'string' && /^\d+$/.test(value.ino), 'Invalid folder connection.')
  return { path: value.path, dev: value.dev, ino: value.ino }
}

function sameGrant(left, right) {
  if (left === null || right === null) return left === right
  return Boolean(left && right && left.path === right.path && left.dev === right.dev && left.ino === right.ino)
}

function fileParts(value) {
  return collection(value, 128, 'file path').map(part => {
    requireThat(typeof part === 'string' && part.length > 0 && part.length <= 1024 && part !== '.' &&
      part !== '..' && !part.includes('/') && !part.includes('\0') &&
      (process.platform !== 'win32' || !/[\\:]/.test(part)), 'Invalid file path.')
    return part
  })
}

function folderProps(data) {
  return {
    ...style(data, 'folder'),
    subtitle: text(data.subtitle ?? '', 'subheading', 100),
    showSubtitle: boolean(data.showSubtitle ?? true, 'subheading visibility')
  }
}

function propertyRecord(row, label) {
  requireThat(object(row), `Invalid ${label}.`)
  return {
    id: id(row.id),
    title: text(row.title, 'title', 240, true),
    createdAt: timestamp(row.createdAt),
    completedAt: row.completedAt === null ? null : timestamp(row.completedAt)
  }
}

function homeworkProps(data, folderIds) {
  const folderId = data.folderId || null
  requireThat(folderId === null || folderIds.has(folderId), 'Choose an existing subject or folder.')
  return {
    title: text(data.title, 'title', 240, true),
    description: text(data.description ?? '', 'details', 6000),
    folderId,
    due: allDay(data.due ?? ''),
    priority: oneOf(data.priority ?? 'medium', priorities, 'priority')
  }
}

function recordProps(data, folderIds) {
  requireThat(folderIds.has(data.folderId), 'Choose an existing subject or folder.')
  return {
    title: text(data.title, 'title', 240, true),
    description: text(data.description ?? '', 'details', 12000),
    folderId: data.folderId,
    kind: oneOf(data.kind, recordKinds, 'record type'),
    due: allDay(data.due ?? '')
  }
}

function folders(state) {
  return state.tabs.flatMap(tab => tab.folders)
}

function initialState() {
  return {
    version, onboarded: false, profile: { name: '' },
    appearance: { theme: 'classic', mode: 'system' },
    dashboard: { panelWidth: 310, sections: Object.fromEntries(sections.map(key => [key, true])) },
    tabs: [{ id: 'subjects', ...style({ name: 'Subjects' }, 'book'), collapsed: false, folders: [] }],
    homework: [], todos: [], records: [], recent: []
  }
}

function validate(state) {
  requireThat(object(state), 'Invalid workspace configuration.')
  requireThat(state.version === version, state.version > version ? 'This workspace needs a newer Scholar version.' : 'Invalid workspace version.')
  requireThat(object(state.profile), 'Invalid profile.')
  const seen = new Set()
  function unique(value) {
    id(value)
    requireThat(!seen.has(value), 'Duplicate record identifier.')
    seen.add(value)
    return value
  }
  const tabs = collection(state.tabs, 100, 'tabs').map(tab => {
    requireThat(object(tab), 'Invalid tab.')
    return {
      id: unique(tab.id), ...style(tab, 'layers'), collapsed: boolean(tab.collapsed, 'tab disclosure'),
      folders: collection(tab.folders, 500, 'folders').map(folder => {
        requireThat(object(folder), 'Invalid folder.')
        return {
          id: unique(folder.id), ...folderProps(folder), collapsed: boolean(folder.collapsed, 'folder disclosure'),
          connection: grant(folder.connection)
        }
      })
    }
  })
  requireThat(tabs.some(tab => tab.id === 'subjects'), 'The Subjects tab is missing.')
  const folderIds = new Set(tabs.flatMap(tab => tab.folders.map(folder => folder.id)))
  return {
    version, onboarded: boolean(state.onboarded, 'onboarding status'),
    profile: { name: text(state.profile.name, 'preferred name', 80) },
    appearance: appearance(state.appearance),
    dashboard: display(state.dashboard), tabs,
    homework: collection(state.homework, 15000, 'homework').map(row => ({
      ...propertyRecord(row, 'assignment'), ...homeworkProps(row, folderIds), id: unique(row.id)
    })),
    todos: collection(state.todos, 15000, 'to-dos').map(row => ({
      ...propertyRecord(row, 'to-do'), id: unique(row.id)
    })),
    records: collection(state.records, 15000, 'subject records').map(row => ({
      ...propertyRecord(row, 'subject record'), ...recordProps(row, folderIds), id: unique(row.id)
    })),
    recent: collection(state.recent, 30, 'recent files').map(row => {
      requireThat(object(row) && folderIds.has(row.folderId), 'Invalid recent document.')
      const parts = fileParts(row.parts)
      requireThat(parts.length, 'Invalid recent document path.')
      return { folderId: row.folderId, parts, openedAt: timestamp(row.openedAt) }
    })
  }
}

function newFolder(data) {
  return { id: randomUUID(), ...folderProps(data), collapsed: true, connection: null }
}

function newTab(data) {
  return { id: randomUUID(), ...style(data, 'layers'), collapsed: false, folders: [] }
}

function find(items, value, label) {
  const item = items.find(row => row.id === value)
  requireThat(item, `This ${label} is no longer available.`)
  return item
}

function move(items, data, label) {
  const item = find(items, data.id, label)
  const index = items.indexOf(item)
  const target = data.target ? items.indexOf(find(items, data.target, label)) :
    Math.max(0, Math.min(items.length - 1, index + oneOf(data.direction, [-1, 1], 'move direction')))
  items.splice(index, 1)
  items.splice(target, 0, item)
}

function removeFolderData(state, ids) {
  for (const row of state.homework) if (ids.has(row.folderId)) row.folderId = null
  state.records = state.records.filter(row => !ids.has(row.folderId))
  state.recent = state.recent.filter(row => !ids.has(row.folderId))
}

function recordChange(items, action, data, props, completed) {
  if (action === 'save' && !data.id) {
    const now = new Date().toISOString()
    items.push({ id: randomUUID(), ...props(), createdAt: now, completedAt: completed ? now : null })
    return
  }
  const item = find(items, data.id, 'item')
  if (action === 'save') {
    Object.assign(item, props())
    if (completed !== undefined) item.completedAt = completed ? (item.completedAt ?? new Date().toISOString()) : null
  }
  if (action === 'toggle') item.completedAt = item.completedAt ? null : new Date().toISOString()
  if (action === 'delete') items.splice(items.indexOf(item), 1)
}

function portable(state) {
  return {
    format: 'scholar-configuration', version, appearance: state.appearance, dashboard: state.dashboard,
    tabs: state.tabs.map(tab => ({
      ...style(tab, 'layers'), primary: tab.id === 'subjects',
      folders: tab.folders.map(folderProps)
    }))
  }
}

function readPortable(config) {
  requireThat(object(config) && config.format === 'scholar-configuration', 'Choose a Scholar configuration file.')
  requireThat(config.version === version, 'This configuration version is unsupported.')
  const tabs = collection(config.tabs, 100, 'tabs').map(tab => {
    requireThat(object(tab), 'Invalid imported tab.')
    return {
      ...style(tab, 'layers'), primary: boolean(tab.primary, 'primary tab'),
      folders: collection(tab.folders, 500, 'folders').map(folder => {
        requireThat(object(folder), 'Invalid imported folder.')
        return folderProps(folder)
      })
    }
  })
  requireThat(tabs.filter(tab => tab.primary).length === 1, 'The configuration needs one Subjects tab.')
  return { format: config.format, version, appearance: appearance(config.appearance), dashboard: display(config.dashboard), tabs }
}

const changes = new Set([
  'onboard', 'profile', 'appearance', 'dashboard', 'tab.save', 'tab.move', 'tab.collapse', 'tab.delete',
  'folder.save', 'folder.colour', 'folder.move', 'folder.collapse', 'folder.delete', 'homework.save', 'homework.toggle',
  'homework.delete', 'todo.save', 'todo.toggle', 'todo.delete', 'record.save', 'record.toggle', 'record.delete'
])

function update(state, type, data = {}) {
  requireThat(object(data), 'Invalid change.')
  const tab = () => find(state.tabs, type.startsWith('folder.') ? data.tabId : data.id, 'tab')
  const folder = () => find(tab().folders, data.id, 'folder')
  const folderIds = () => new Set(folders(state).map(item => item.id))

  switch (type) {
    case 'onboard': {
      requireThat(!state.onboarded, 'Scholar setup is already complete.')
      const subjects = collection(data.subjects ?? [], 100, 'initial subjects')
      state.profile.name = text(data.name ?? '', 'preferred name', 80)
      state.appearance = appearance({ ...state.appearance, mode: data.mode ?? state.appearance.mode })
      find(state.tabs, 'subjects', 'tab').folders.push(...subjects.map(name => newFolder({ name })))
      if (data.tab?.trim()) state.tabs.push(newTab({ name: data.tab }))
      state.onboarded = true
      break
    }
    case 'profile':
      state.profile.name = text(data.name, 'preferred name', 80)
      break
    case 'appearance':
      state.appearance = appearance({ ...state.appearance, ...data })
      break
    case 'dashboard':
      state.dashboard = display({ ...state.dashboard, ...data, sections: { ...state.dashboard.sections, ...data.sections } })
      break
    case 'tab.save':
      if (data.id) Object.assign(tab(), style(data, 'layers'))
      else state.tabs.push(newTab(data))
      break
    case 'tab.move':
      move(state.tabs, data, 'tab')
      break
    case 'tab.collapse':
      tab().collapsed = boolean(data.collapsed, 'tab disclosure')
      break
    case 'tab.delete': {
      requireThat(data.id !== 'subjects', 'The Subjects tab is required.')
      const item = tab()
      removeFolderData(state, new Set(item.folders.map(entry => entry.id)))
      state.tabs.splice(state.tabs.indexOf(item), 1)
      break
    }
    case 'folder.save':
      if (data.id) Object.assign(folder(), folderProps(data))
      else tab().folders.push(newFolder(data))
      break
    case 'folder.colour':
      folder().color = accentColour(data.color)
      break
    case 'folder.move':
      move(tab().folders, data, 'folder')
      break
    case 'folder.collapse':
      folder().collapsed = boolean(data.collapsed, 'folder disclosure')
      break
    case 'folder.delete': {
      const item = folder()
      removeFolderData(state, new Set([item.id]))
      tab().folders.splice(tab().folders.indexOf(item), 1)
      break
    }
    case 'folder.connection': {
      const item = folder()
      requireThat(sameGrant(item.connection, data.expected), 'The folder connection changed. Try again.')
      item.connection = grant(data.connection)
      state.recent = state.recent.filter(row => row.folderId !== data.id)
      break
    }
    case 'recent.add': {
      const parts = fileParts(data.parts)
      const item = find(folders(state), data.folderId, 'folder')
      requireThat(parts.length && item.connection, 'Invalid recent document.')
      requireThat(sameGrant(item.connection, data.expected), 'The folder connection changed. Try again.')
      state.recent = [
        { folderId: data.folderId, parts, openedAt: new Date().toISOString() },
        ...state.recent.filter(row => row.folderId !== data.folderId || JSON.stringify(row.parts) !== JSON.stringify(parts))
      ].slice(0, 30)
      break
    }
    case 'recent.clear':
      state.recent = []
      break
    case 'config.import': {
      const config = readPortable(data.config)
      const primary = find(state.tabs, 'subjects', 'tab')
      const pristine = state.tabs.length === 1 && !primary.folders.length && primary.name === 'Subjects' &&
        primary.icon === 'book' && !primary.description && !primary.color && !primary.collapsed
      if (pristine) state.tabs = []
      for (const entry of config.tabs) {
        const destination = entry.primary ? primary : newTab(entry)
        if (entry.primary && pristine) Object.assign(primary, style(entry, 'book'))
        if (pristine || !entry.primary) state.tabs.push(destination)
        destination.folders.push(...entry.folders.map(newFolder))
      }
      if (data.appearance === true) {
        state.appearance = config.appearance
        state.dashboard = config.dashboard
      }
      break
    }
    case 'homework.save': case 'homework.toggle': case 'homework.delete':
      recordChange(state.homework, type.split('.')[1], data, () => homeworkProps(data, folderIds()),
        data.completed === undefined ? undefined : boolean(data.completed, 'completion status'))
      break
    case 'todo.save': case 'todo.toggle': case 'todo.delete':
      recordChange(state.todos, type.split('.')[1], data, () => ({ title: text(data.title, 'title', 240, true) }))
      break
    case 'record.save': case 'record.toggle': case 'record.delete':
      recordChange(state.records, type.split('.')[1], data, () => recordProps(data, folderIds()))
      break
    default:
      throw new Error('Unknown workspace change.')
  }
}

module.exports = {
  initialState, validate, update, changes, portable, readPortable, fileParts, sameGrant,
  greeting, localDate, homeworkBuckets
}
