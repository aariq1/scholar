import { appearanceModes, previewAccents, themes } from '/shared/themes.mjs'
import { greeting, homeworkBuckets, localDate } from '/shared/dates.mjs'
import { allFolders, badge, button, checked, dateLabel, empty, escape, icon, iconButton, pageHeader, recentKey, selected } from '/ui/ui.mjs'

export const templates = {
  VCE: [],
  HSC: [],
  IB: []
}

export function onboarding(draft) {
  const suggestions = templates[draft.template] ?? []
  return `<div class="onboarding-shell"><aside class="onboarding-brand">
    <img src="/assets/scholar.png" alt="" class="onboarding-icon">
    <div class="wordmark">SCHOLAR</div>
    <p>Your subjects, homework and files in one study workspace.</p>
  </aside><main class="onboarding-main"><form data-submit="onboard">
    <h1>Make Scholar yours</h1><p class="intro">Choose a name, start with a few subjects, and make changes anytime.</p>
    <label>Preferred name<input name="name" maxlength="80" placeholder="What should Scholar call you?" value="${escape(draft.name)}" autocomplete="off"></label>
    <fieldset class="onboarding-subjects"><legend>Subjects</legend>
    <div class="subject-chips">${draft.subjects.map((subject, index) =>
      `<span class="subject-chip">${escape(subject)}${iconButton('Remove ' + subject, 'onboard-remove', 'close', { id: String(index) })}</span>`
    ).join('')}</div>
    <div class="add-subject-line">
    <input name="subject" maxlength="80" aria-label="Subject name" placeholder="Add a subject" value="${escape(draft.subject)}" autocomplete="off">
    ${button('Add subject', 'onboard-add', { className: 'secondary', icon: 'plus' })}</div>
    <label class="template-picker">Education template<select name="template" id="education-template">
      <option value="">Choose a template (optional)</option>${Object.keys(templates).map(name => `<option ${selected(name, draft.template)}>${name}</option>`).join('')}
    </select></label>
    ${suggestions.length ? `<div class="template-subjects">${suggestions.map(name =>
      button(name, 'onboard-template', { id: name, pressed: draft.subjects.includes(name), className: 'subject-option' })).join('')}</div>` : ''}
    </fieldset>
    <div class="form-split"><label>Appearance<select name="mode">${appearanceOptions(draft.mode)}</select></label><label>Extra tab (optional)<input name="tab" maxlength="80" placeholder="e.g. Tutoring" value="${escape(draft.tab)}"></label></div>
    <div class="onboarding-footer"><button type="submit" class="primary">Open Scholar ${icon('arrow')}</button>
    ${button('Skip for now', 'onboard-skip', { className: 'text-button' })}</div>
  </form></main></div>`
}

export function sidebar(state, route, homeworkStatus, homeworkExpanded) {
  const active = (name, id) => route.name === name && (id === undefined || route.id === id)
  const navButton = (label, page, symbol, extra = '') => button(label, 'navigate', {
    target: page, icon: symbol, className: `nav-button ${active(page) ? 'active' : ''}`,
    data: `${active(page) ? 'aria-current="page"' : ''} ${extra}`
  })
  return `<aside class="sidebar">
    <div class="brand">${icon('book', 'brand-book')}<strong class="wordmark">SCHOLAR</strong></div>
    <nav aria-label="Workspace"><div class="nav-scroll">
    <div class="nav-fixed">${navButton('Home', 'home', 'home')}
    <div class="nav-homework"><div class="nav-parent">
      ${button('Homework', 'toggle-homework-group', { icon: 'calendar', className: 'nav-label nav-heading', expanded: homeworkExpanded })}
      ${iconButton((homeworkExpanded ? 'Collapse' : 'Expand') + ' Homework', 'toggle-homework-group',
        homeworkExpanded ? 'down' : 'right', { className: 'chevron', expanded: homeworkExpanded })}
    </div>
    <div class="nav-homework-links" ${homeworkExpanded ? '' : 'hidden'}>
      ${homeworkFilters.map(([id, label, symbol]) => {
        const selected = active('homework') && homeworkStatus === id
        return button(label, 'navigate', { target: 'homework', id, icon: symbol, className: 'nav-button ' + (selected ? 'active' : ''),
          data: selected ? 'aria-current="page"' : '' })
      }).join('')}
    </div></div></div>
    <hr class="nav-divider">
    ${state.tabs.map((tab, index) => {
      const activeParent = active('tab', tab.id)
      const childActive = route.name === 'folder' && tab.folders.some(folder => folder.id === route.id)
      return `<div class="nav-group" data-tab-order="${escape(tab.name)}">
        <div class="nav-parent ${activeParent || (tab.collapsed && childActive) ? 'active' : ''}" draggable="true" data-drag-kind="tab" data-drag-id="${tab.id}">
          <button type="button" class="nav-label nav-heading" data-action="navigate" data-target="tab" data-id="${tab.id}" data-tooltip="${escape(tab.name)}" ${activeParent ? 'aria-current="page"' : ''}>
          ${tab.id === 'subjects' && tab.icon === 'book' ? icon('stack') : badge(tab, index, 'nav-icon')}<span>${escape(tab.name)}</span></button>
          ${iconButton((tab.collapsed ? 'Expand ' : 'Collapse ') + tab.name, 'toggle-tab', tab.collapsed ? 'right' : 'down', { id: tab.id, expanded: !tab.collapsed, className: 'chevron' })}
        </div>
        <div class="nav-children" ${tab.collapsed ? 'hidden' : ''}>
          ${tab.folders.map((folder, index) => `<div class="nav-child ${active('folder', folder.id) ? 'active' : ''}"
            draggable="true" data-drag-kind="folder" data-drag-id="${folder.id}" data-drag-tab="${tab.id}">
            <button type="button" class="nav-label" data-action="navigate" data-target="folder" data-id="${folder.id}"
            aria-label="${escape(folder.name)}" ${active('folder', folder.id) ? 'aria-current="page"' : ''}>
            ${tab.id === 'subjects'
              ? subjectBadge(folder, index, 'nav-icon')
              : badge({ ...folder, icon: folder.icon === 'folder' ? 'folder-solid' : folder.icon }, index, 'nav-icon')}<span>${escape(folder.name)}
            ${folder.subtitle && folder.showSubtitle ? `<small>${escape(folder.subtitle)}</small>` : ''}</span></button>
          </div>`).join('')}
        </div></div>`
    }).join('')}</div>
    <div class="nav-add-tab" data-tab-background>${iconButton('Add tab', 'add-tab', 'plus')}</div>
    <div class="nav-bottom">
      <div class="todo-nav">${navButton('To-Do', 'todos', 'list')}<span aria-hidden="true" class="status-dot ${state.todos.some(item => !item.completedAt) ? 'pending' : ''}"></span></div>
      ${navButton('Settings', 'settings', 'settings')}
    </div></nav></aside>`
}

function section(title, body, trailing = '', extra = '') {
  return `<section class="section ${extra}"><div class="section-heading"><h2>${escape(title)}</h2>${trailing}</div>${body}</section>`
}

function subjectBadge(subject, index, className = 'subject-folder-icon') {
  return badge({ ...subject, icon: 'folder-solid' }, index, className)
}

function folderCards(entries) {
  return `<div class="folder-grid">${entries.map((entry, index) => `<button type="button" class="folder-card"
    data-action="navigate" data-target="folder" data-id="${entry.id}">
    ${subjectBadge(entry, index)}
    <span class="folder-card-text"><strong>${escape(entry.name)}</strong>
    ${entry.showSubtitle && entry.subtitle ? `<small>${escape(entry.subtitle)}</small>` : ''}</span>
    ${icon('right', 'row-caret')}</button>`).join('')}</div>`
}

export function homeworkRows(items, state, { compact = false } = {}) {
  const names = new Map(allFolders(state).map(folder => [folder.id, folder]))
  const today = localDate()
  return `<div class="work-list">${items.map(item => {
    const folder = names.get(item.folderId)
    const overdue = item.due && item.due < today && !item.completedAt
    return `<div class="work-row ${item.completedAt ? 'done' : ''}">
      <button type="button" class="completion" aria-pressed="${Boolean(item.completedAt)}"
      aria-label="${item.completedAt ? 'Reopen' : 'Complete'} ${escape(item.title)}"
      data-action="toggle-homework" data-id="${item.id}">${item.completedAt ? icon('check') : ''}</button>
      <div class="work-main"><button type="button" class="bare-title" data-action="edit-homework" data-id="${item.id}">${escape(item.title)}</button>
      <div class="work-meta">${folder?.color ? `<i class="work-dot" data-color="${escape(folder.color)}"></i>` : ''}
      <span>${escape(folder?.name ?? 'Unassigned')}</span><span class="${overdue ? 'overdue-date' : ''}">${overdue ? 'Overdue · ' : ''}${dateLabel(item.due)}</span></div></div>
      <span class="priority ${item.priority}">${item.priority}</span>
      ${iconButton('Information for ' + item.title, 'homework-info', 'info', { id: item.id })}
      ${compact ? '' : iconButton('Edit homework ' + item.title, 'edit-homework', 'edit', { id: item.id })}
    </div>`
  }).join('')}</div>`
}

export function dashboard(state) {
  const buckets = homeworkBuckets(state.homework)
  const sections = state.dashboard.sections
  const subjects = state.tabs.find(tab => tab.id === 'subjects')
  const date = new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const main = [
    sections.subjects ? section('My subjects',
      subjects.folders.length ? folderCards(subjects.folders.slice(0, 8)) :
        empty('book', 'Your subjects go here', 'Add a subject to organise homework, notes and files.',
          button('Add subject', 'add-folder', { id: subjects.id, icon: 'plus', className: 'secondary' })),
      button('All subjects', 'navigate', { target: 'tab', id: 'subjects', icon: 'right', className: 'text-button icon-last' })) : '',
    sections.upcoming ? section('Upcoming Deadlines',
      buckets.nextSevenDays.length ? homeworkRows(buckets.nextSevenDays, state, { compact: true }) :
        empty('calendar', 'No upcoming deadlines', 'Homework due in the next 7 days appears here.')) : '',
    sections.today ? section('Today’s Homework',
      (buckets.today.length ? homeworkRows(buckets.today, state, { compact: true }) :
        empty('status-check', 'Nothing due today', 'Homework due today appears here until you complete it.')) +
      (buckets.overdue.length ? `<h3 class="home-overdue">Overdue</h3>${homeworkRows(buckets.overdue, state, { compact: true })}` : '')) : ''
  ].join('')
  const folderNames = new Map(allFolders(state).map(folder => [folder.id, folder.name]))
  const recent = state.recent.slice(0, 7).map(entry => {
    const name = folderNames.get(entry.folderId)
    return `<button type="button" class="recent-row" data-action="open-recent" data-id="${escape(recentKey(entry))}">
      <span class="recent-icon">${icon('file')}</span><span><strong>${escape(entry.parts.at(-1))}</strong><small>${escape(name)}</small></span>
      ${icon('right', 'row-caret')}</button>`
  }).join('')
  const right = [
    sections.summary ? section('Academic overview', `<dl class="overview">
      <div><dt>Open homework</dt><dd>${buckets.pending.length}</dd></div>
      <div><dt>Due today</dt><dd>${buckets.today.length}</dd></div>
      <div><dt>Overdue</dt><dd class="overdue-count">${buckets.overdue.length}</dd></div>
      <div><dt>Completed</dt><dd>${buckets.completed.length}</dd></div></dl>`) : '',
    sections.recent ? section('Recent documents', recent || empty('file', 'No recent documents', 'Open a file from a connected folder.')) : ''
  ].join('')
  return `${pageHeader(greeting(state.profile.name), date,
    button('New homework', 'new-homework', { icon: 'plus', className: 'primary' }))}
    <div class="dashboard-grid ${right && main ? 'split-dashboard' : ''}">
    ${main ? `<div class="dashboard-main">${main}</div>` : ''}
    ${right && main ? '<div id="dashboard-resizer" role="separator" aria-label="Resize academic overview" aria-orientation="vertical" aria-valuemin="230" aria-valuemax="440" aria-valuenow="' + state.dashboard.panelWidth + '" tabindex="0"></div>' : ''}
    ${right ? `<aside aria-label="Dashboard overview" class="dashboard-panel">${right}</aside>` : ''}
    ${!main && !right ? empty('home', 'Your dashboard sections are hidden', '',
      button('Dashboard settings', 'navigate', { target: 'settings', className: 'secondary' })) : ''}</div>`
}

const homeworkFilters = [
  ['all', 'All Homework', 'list'], ['upcoming', 'Upcoming', 'clock'], ['overdue', 'Overdue', 'warning'], ['completed', 'Completed', 'status-check']
]
export function homeworkPage(state, filters) {
  const names = allFolders(state)
  return `${pageHeader('Homework', 'Track assignments and due dates across your workspace.',
    button('New homework', 'new-homework', { icon: 'plus', className: 'primary' }))}
    <div class="toolbar"><div class="segmented" aria-label="Homework status">
    ${homeworkFilters.map(([id, label]) => button(label, 'homework-filter', { id, pressed: id === filters.status })).join('')}</div>
    <div class="toolbar-controls"><input type="search" id="homework-search" value="${escape(filters.query)}" placeholder="Search homework" aria-label="Search homework">
    <select id="homework-subject" aria-label="Filter by subject"><option value="">All subjects and folders</option>
    <option value="unassigned" ${selected('unassigned', filters.folder)}>Unassigned</option>${names.map(folder => `<option value="${folder.id}" ${selected(folder.id, filters.folder)}>${escape(folder.name)}${folder.tabId === 'subjects' ? '' : ' · ' + escape(folder.tabName)}</option>`).join('')}</select></div></div>
    <div id="homework-results">${homeworkResults(state, filters)}</div>`
}

export function homeworkResults(state, filters) {
  const buckets = homeworkBuckets(state.homework)
  const entries = filters.status === 'all' ? [...state.homework].sort((a, b) =>
    Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)) || (a.due || '9999').localeCompare(b.due || '9999')) :
    filters.status === 'upcoming' ? [...buckets.today, ...buckets.upcoming] : buckets[filters.status]
  const list = entries.filter(item =>
    (!filters.folder || (item.folderId ?? 'unassigned') === filters.folder) &&
    (item.title + ' ' + item.description).toLowerCase().includes(filters.query.trim().toLowerCase()))
  return list.length ? homeworkRows(list, state) : empty('checklist', 'No homework to show',
    filters.query || filters.folder ? 'Try another search or subject.' : 'Assignments matching this view will appear here.')
}

export function tabPage(tab) {
  const subject = tab.id === 'subjects'
  const label = subject ? 'subject' : 'folder'
  const add = button('Add ' + label, 'add-folder', { id: tab.id, icon: 'plus', className: 'primary' })
  return `${pageHeader(tab.name, tab.description, `<div class="header-actions">${iconButton(tab.name + ' options', 'tab-options', 'more', { id: tab.id })}${add}</div>`)}
    ${tab.folders.length ? `<div class="organiser-list">${tab.folders.map((folder, index) =>
      `<div class="organiser-row" data-drag-kind="folder" data-drag-id="${folder.id}" data-drag-tab="${tab.id}">
        <span class="drag-handle" draggable="true" data-tooltip="Drag to reorder">${icon('grip')}</span>
        <button type="button" class="organiser-target" data-action="navigate" data-target="folder" data-id="${folder.id}">
          ${subject ? subjectBadge(folder, index) : badge(folder, index)}<span><strong>${escape(folder.name)}</strong>
          ${folder.subtitle && folder.showSubtitle ? `<small>${escape(folder.subtitle)}</small>` : ''}</span>
        </button>
        ${folder.connection ? `<span class="connection-label">${icon('link')} Connected</span>` : ''}
        ${iconButton(folder.name + ' options', 'folder-options', 'more', { id: folder.id })}
      </div>`).join('')}</div>` : empty('folder', 'No ' + label + 's yet',
        subject ? 'Add a subject for your classes and connected documents.' : 'Add a folder to organise this tab.', add)}`
}

const workspacePages = [
  ['homework', 'Homework'], ['study', 'Study'], ['todo', 'To-Do'], ['note', 'Notes'], ['files', 'Resources'], ['papers', 'Past Papers']
]
export function folderPage(state, folder, tab, active) {
  const label = tab.id === 'subjects' ? 'subject' : 'folder'
  const subtitle = folder.showSubtitle ? folder.subtitle : ''
  const description = [subtitle, folder.description].filter(Boolean).join(' · ')
  const folderIndex = tab.folders.indexOf(folder)
  const titleIcon = tab.id === 'subjects'
    ? subjectBadge(folder, folderIndex, 'page-item-icon')
    : badge(folder, folderIndex, 'page-item-icon')
  const catalogue = `<div class="workspace-tabs segmented" aria-label="Folder views">
  ${workspacePages.map(([id, name]) => button(name, 'folder-page', { id, pressed: id === active })).join('')}</div>`
  const rows = state.homework.filter(item => item.folderId === folder.id)
  let content
  if (active === 'files' || active === 'papers') {
    content = '<div id="documents" aria-live="polite"></div>'
  } else if (active === 'homework') {
    const add = button('New homework', 'new-homework', { id: folder.id, icon: 'plus', className: 'secondary' })
    content = section('Assignments', rows.length ? homeworkRows(rows, state) :
      empty('checklist', 'No homework yet', 'Add an assignment for this ' + label + '.'), add)
  } else {
    const names = { study: 'Study tasks', todo: 'To-dos', note: 'Notes' }
    const single = { study: 'study task', todo: 'to-do', note: 'note' }[active]
    const records = state.records.filter(item => item.folderId === folder.id && item.kind === active)
    content = section(names[active], records.length ? `<div class="work-list">${records.map(item => `<div class="work-row">
      ${active === 'note' ? icon('file') : `<button type="button" class="completion" aria-pressed="${Boolean(item.completedAt)}"
      aria-label="${item.completedAt ? 'Reopen' : 'Complete'} ${escape(item.title)}" data-action="toggle-record" data-id="${item.id}">${item.completedAt ? icon('check') : ''}</button>`}
      <div class="work-main"><button type="button" class="bare-title" data-action="edit-record" data-id="${item.id}">${escape(item.title)}</button>
      ${item.description ? `<p class="record-summary">${escape(item.description)}</p>` : ''}
      ${item.due ? `<small>${dateLabel(item.due)}</small>` : ''}</div>
      ${iconButton('Edit ' + item.title, 'edit-record', 'edit', { id: item.id })}</div>`).join('')}</div>`
      : empty(active === 'note' ? 'file' : 'checklist', 'No ' + names[active].toLowerCase() + ' yet', ''),
      button('Add ' + single, 'add-record', { id: folder.id, target: active, icon: 'plus', className: 'secondary' }))
  }
  return `<div class="breadcrumb-top">${button(tab.name, 'navigate', { target: 'tab', id: tab.id, className: 'text-button', icon: 'left' })}</div>
    ${pageHeader(folder.name, description, button('Edit ' + label, 'edit-folder', { id: folder.id, target: tab.id, icon: 'edit', className: 'secondary' }), titleIcon)}
    ${catalogue}${content}`
}

export function resourcesPage(state) {
  const entries = allFolders(state).filter(folder => folder.connection)
  return `${pageHeader('Resources', 'Browse connected folders in their original locations.')}
    ${entries.length ? `<div class="organiser-list">${entries.map(entry => `<button type="button" class="resource-link"
      data-action="navigate" data-target="folder" data-id="${entry.id}" data-doc-page="files">
      ${entry.tabId === 'subjects' ? subjectBadge(entry, entry.folderIndex, '') : badge(entry, entry.folderIndex)}<span><strong>${escape(entry.name)}</strong><small>${escape(entry.tabName)}</small></span>
      ${icon('right', 'row-caret')}</button>`).join('')}</div>` :
      empty('link', 'No folders connected', 'Open a subject or folder and connect its Resources directory.',
        button('Go to Subjects', 'navigate', { target: 'tab', id: 'subjects', icon: 'right', className: 'secondary' }))}`
}

export function todosPage(state) {
  const pending = state.todos.filter(item => !item.completedAt)
  const done = state.todos.filter(item => item.completedAt)
  const rows = entries => `<div class="work-list">${entries.map(item => `<div class="work-row ${item.completedAt ? 'done' : ''}">
    <button type="button" class="completion" aria-label="${item.completedAt ? 'Reopen' : 'Complete'} ${escape(item.title)}"
      aria-pressed="${Boolean(item.completedAt)}" data-action="toggle-todo" data-id="${item.id}">${item.completedAt ? icon('check') : ''}</button>
    <button type="button" class="bare-title work-main" data-action="edit-todo" data-id="${item.id}">${escape(item.title)}</button>
    ${iconButton('Delete ' + item.title, 'delete-todo', 'close', { id: item.id })}</div>`).join('')}</div>`
  return `${pageHeader('To-Do', 'Keep a separate checklist for everyday tasks.')}
    <form class="add-todo" data-submit="todo.save"><input name="title" aria-label="New to-do" placeholder="Add a task" required maxlength="240">
    <button type="submit" class="primary">${icon('plus')} Add task</button></form>
    ${pending.length ? section('Open tasks', rows(pending)) : empty('list', 'No open tasks', '')}
    ${done.length ? section('Completed', rows(done)) : ''}`
}

const dashboardLabels = { subjects: 'My subjects', today: 'Due today and overdue', upcoming: 'Upcoming deadlines', summary: 'Academic overview', recent: 'Recent documents' }

function modeLabel(mode) {
  return mode[0].toUpperCase() + mode.slice(1)
}

function appearanceOptions(active) {
  return appearanceModes.map(mode => `<option value="${mode}" ${selected(mode, active)}>${modeLabel(mode)}</option>`).join('')
}

function themeCard(theme, active) {
  return `<button type="button" class="theme-card" data-action="select-theme" data-theme-option="${theme.id}"
    aria-pressed="${theme.id === active}" aria-label="${theme.name}" aria-describedby="theme-description-${theme.id}">
    <span class="theme-preview" aria-hidden="true">
      <span class="theme-preview-sidebar"><i></i><i></i><i></i></span>
      <span class="theme-preview-workspace"><i></i><span class="theme-preview-folders">${previewAccents.map(accent =>
        `<i data-folder-accent="${accent}"></i>`).join('')}</span><span class="theme-preview-panel"></span></span>
    </span>
    <span class="theme-card-label"><span>${theme.name}</span><span class="theme-active-mark">${icon('check')}</span></span>
    <span class="theme-card-description" id="theme-description-${theme.id}">${theme.description}</span>
  </button>`
}

export function settingsPage(state, appearance = state.appearance) {
  return `${pageHeader('Settings', 'Personalise your Scholar workspace.')}
    <div class="settings-stack">
    <section class="settings-section"><h2>Personalisation</h2>
      <form class="setting-row" data-submit="profile"><div><label for="preferred-name">Preferred name</label><small id="name-help">Used in your Home greeting.</small></div>
      <div class="settings-control"><input id="preferred-name" name="name" aria-describedby="name-help" maxlength="80" value="${escape(state.profile.name)}">
      <button type="submit" class="secondary">Save name</button></div></form></section>
    <section class="settings-section"><div class="theme-settings">
      <div class="appearance-row"><h2 id="appearance-heading">Appearance</h2>
        <fieldset class="appearance-modes" aria-labelledby="appearance-heading">
          ${appearanceModes.map(mode => `<label><input type="radio" name="appearance-mode" value="${mode}" ${checked(appearance.mode === mode)}>
            <span>${modeLabel(mode)}</span></label>`).join('')}
        </fieldset>
      </div>
      <div class="themes-gallery">
        <h2 id="themes-heading">Themes</h2>
        <p>Choose a palette for the app and its subject folders.</p>
        <div class="theme-grid" role="group" aria-labelledby="themes-heading">${themes.map(theme => themeCard(theme, appearance.theme)).join('')}</div>
      </div>
    </div></section>
    <section class="settings-section"><h2>Dashboard</h2><div class="settings-checks">
      ${Object.entries(dashboardLabels).map(([id, label]) => `<label class="check-label"><input type="checkbox" name="dashboard-section" value="${id}" ${checked(state.dashboard.sections[id])}> ${label}</label>`).join('')}
    </div></section>
    <section class="settings-section"><h2>Workspace</h2>
      <div class="setting-row"><div>Tabs and subjects<small>Use the sidebar or manage the Subjects tab.</small></div>
      <div class="settings-control">${button('Manage subjects', 'navigate', { target: 'tab', id: 'subjects', className: 'secondary' })}${button('Add tab', 'add-tab', { className: 'secondary' })}</div></div>
    </section>
    <section class="settings-section"><h2>Data</h2>
      <div class="setting-row"><div>Share your setup<small>Share tabs, folders and appearance preferences.</small></div>
      <div class="settings-control">${button('Export configuration', 'export-config', { className: 'secondary' })}${button('Import configuration', 'import-config', { className: 'secondary' })}</div></div>
      <div class="setting-row"><div>Recent documents<small>Clear the history shown on Home.</small></div>
      ${button('Clear history', 'clear-recent', { className: 'secondary', disabled: !state.recent.length })}</div>
    </section>
    <section class="settings-section" aria-labelledby="developer-options"><h2 id="developer-options">Developer Options</h2>
      <div class="setting-row"><div>Test initial setup<small>Clear local Scholar data and reopen onboarding.</small></div>
      ${button('Reset App to Initial Setup', 'workspace-reset', { className: 'danger', icon: 'warning' })}</div></section>
    <section id="about" class="settings-section"><h2>About</h2><div class="about-row"><img src="/assets/scholar.png" alt="">
      <strong>Scholar - Version 1.2.0</strong></div></section></div>`
}
