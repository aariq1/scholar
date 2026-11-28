import { isPastPapers } from '/shared/file-names.mjs'
import { api, button, empty, errorMessage, escape, icon, iconButton, toast } from '/ui/ui.mjs'

const pageSize = 80
const modifiedDate = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
const isPDF = name => /\.pdf$/i.test(name)


function sizeLabel(size) {
  if (size < 1024) return size + ' B'
  if (size < 1024 ** 2) return Math.round(size / 1024) + ' KB'
  return (size / 1024 ** 2).toFixed(1) + ' MB'
}

export function documentBrowser(openDocument) {
  let folder
  let mode
  let parts = []
  let root = []
  let entries = []
  let visible = []
  let sort = 'name'
  let count = pageSize
  let query = ''
  let generation = 0
  let issue = ''
  let watchIssue = ''
  let loading = false
  let openSinglePaper = false

  function updateList() {
    const results = document.querySelector('#file-results')
    if (!results) return
    const needle = query.trim().toLowerCase()
    const filtered = entries.filter(entry => entry.name.toLowerCase().includes(needle))
    if (sort === 'modified') filtered.sort((a, b) => Number(b.directory) - Number(a.directory) || b.modified - a.modified)
    if (sort === 'reverse') filtered.sort((a, b) => Number(b.directory) - Number(a.directory) || b.name.localeCompare(a.name, undefined, { numeric: true }))
    visible = filtered.slice(0, count)
    results.innerHTML = visible.length ? `<div class="files-list">${visible.map((entry, index) => {
      const opts = { id: String(index) }
      const pdf = !entry.directory && isPDF(entry.name)
      const action = entry.directory ? 'file-directory' : pdf ? 'file-preview' : 'file-open'
      return `<div class="file-row"><button type="button" class="file-target" data-action="${action}" data-id="${index}">
        <span class="file-icon ${entry.directory ? 'directory' : ''}">${icon(entry.directory ? 'folder' : 'file')}</span>
        <span><strong>${escape(entry.name)}</strong><small>${entry.directory ? 'Folder' : sizeLabel(entry.size)}</small></span></button>
        <span class="file-date">${modifiedDate.format(entry.modified)}</span>
        <span class="file-actions">${entry.directory ? icon('right') :
          (pdf ? iconButton('Preview ' + entry.name, 'file-preview', 'eye', opts) : '') +
          iconButton('Open ' + entry.name + ' in default app', 'file-open', 'external', opts)}</span></div>`
    }).join('')}</div>
    ${filtered.length > visible.length ? `<div class="file-more">${button('Show more files', 'file-more', { className: 'secondary' })}
    <span>Showing ${visible.length} of ${filtered.length}</span></div>` : ''}` :
      empty(needle ? 'file' : 'folder', needle ? 'No matching files' : 'This folder is empty', '')
  }

  function view() {
    const target = document.querySelector('#documents')
    if (!target || !folder) return
    const title = mode === 'papers' ? 'Past Papers' : 'Connected resources'
    if (!folder.connection) {
      target.innerHTML = empty('link', 'Connect a folder', 'Choose an existing folder to browse and open its original files.',
        button('Connect folder', 'connect-folder', { id: folder.id, icon: 'link', className: 'primary' }))
      return
    }
    const rootName = folder.connection.path.split(/[/\\]/).filter(Boolean).at(-1) ?? folder.connection.path
    const listing = loading ? '<p class="doc-message">Reading folder…</p>' :
      issue ? empty('folder', 'Folder unavailable', issue,
        button('Try again', 'file-refresh', { className: 'secondary' })) :
      mode === 'papers' && !parts.length && !root.some(isPastPapers) ?
        empty('folder', 'No Past Papers folder found', 'A folder named Past Papers inside this connected folder will appear here automatically.') :
        `<div class="file-tools"><input type="search" id="file-search" placeholder="Filter files" aria-label="Filter files" value="${escape(query)}">
        <select id="file-sort" aria-label="Sort files"><option value="name" ${sort === 'name' ? 'selected' : ''}>Name, A–Z</option>
        <option value="reverse" ${sort === 'reverse' ? 'selected' : ''}>Name, Z–A</option>
        <option value="modified" ${sort === 'modified' ? 'selected' : ''}>Recently modified</option></select></div><div id="file-results"></div>`
    target.innerHTML = `<div class="document-heading"><div><h2>${title}</h2><small data-tooltip="${escape(folder.connection.path)}">${escape(rootName)}</small></div>
      <div class="header-actions">${button('Reconnect', 'connect-folder', { id: folder.id, className: 'secondary' })}
      ${iconButton('Disconnect folder', 'disconnect-folder', 'close', { id: folder.id })}</div></div>
      ${parts.length ? `<nav class="file-breadcrumbs" aria-label="File path">
      ${button(mode === 'papers' ? 'Past Papers' : rootName, 'file-breadcrumb', { id: '0', className: 'text-button' })}
      ${parts.map((name, index) => icon('right') + button(name, 'file-breadcrumb', { id: String(index + 1), className: 'text-button' })).join('')}</nav>` : ''}
      ${watchIssue ? '<p class="doc-message warning">Live updates are unavailable for this connection. Use Try again to reconnect the watcher.</p>' : ''}${listing}
      ${watchIssue && !issue && !loading ? button('Try again', 'file-refresh', { className: 'secondary' }) : ''}`
    updateList()
  }

  async function reload({ showLoading = false, background = false } = {}) {
    if (!folder?.connection) return view()
    const revision = ++generation
    const id = folder.id
    const currentParts = [...parts]
    const currentMode = mode
    if (showLoading) {
      loading = true
      view()
    }
    try {
      const top = currentMode === 'papers' ? await api.list(id, []) : []
      if (revision !== generation) return
      const papers = top.filter(isPastPapers)
      if (currentMode === 'papers') {
        if (openSinglePaper && papers.length === 1) parts = papers[0].parts
        else if (currentParts.length && !papers.some(entry => entry.name === currentParts[0])) parts = []
        openSinglePaper = false
      }
      const nested = parts.length ? await api.list(id, parts) : null
      const next = currentMode === 'papers' ? nested ?? papers : nested ?? await api.list(id, [])
      if (revision !== generation) return
      root = top
      entries = next
      const canUpdateInPlace = background && !issue && !watchIssue && document.querySelector('#file-results')
        && (mode !== 'papers' || parts.length || next.length)
        && currentParts.length === parts.length
      issue = ''
      loading = false
      if (canUpdateInPlace) updateList()
      else view()
    } catch (error) {
      if (revision !== generation) return
      issue = errorMessage(error)
      loading = false
      view()
    }
  }

  async function subscribe(id) {
    const expected = folder?.connection
    watchIssue = ''
    try {
      await api.watch(id)
    } catch {
      if (folder?.id === id && expected === folder?.connection) {
        watchIssue = 'Unavailable'
        view()
      }
    }
  }

  return {
    set(next, nextMode, reconnect = false) {
      const same = folder?.id === next?.id && mode === nextMode &&
        JSON.stringify(folder?.connection) === JSON.stringify(next?.connection)
      if (same && !reconnect) return view()
      const rewatch = reconnect || folder?.id !== next?.id || JSON.stringify(folder?.connection) !== JSON.stringify(next?.connection)
      folder = next
      mode = nextMode
      openSinglePaper = nextMode === 'papers'
      generation++
      parts = []
      root = []
      entries = []
      issue = ''
      if (rewatch) watchIssue = ''
      loading = false
      query = ''
      count = pageSize
      if (rewatch) void subscribe(next?.connection ? next.id : null)
      if (next) void reload({ showLoading: true })
    },
    changed({ id, watching }) {
      if (folder?.id !== id) return
      if (!watching) watchIssue = 'Unavailable'
      void reload({ background: true })
    },
    refresh() {
      void subscribe(folder?.id)
      void reload({ showLoading: true })
    },
    search(value) {
      query = value
      count = pageSize
      updateList()
    },
    sort(value) {
      sort = value
      updateList()
    },
    act(action, index) {
      if (action === 'file-more') {
        count += pageSize
        updateList()
        return
      }
      if (action === 'file-breadcrumb' || action === 'file-directory') {
        const next = action === 'file-breadcrumb' ? parts.slice(0, index) : visible[index]?.parts
        if (!next) return
        parts = next
        query = ''
        count = pageSize
        void reload({ showLoading: true })
        return
      }
      const document = visible[index]
      if (document) return openDocument(folder.id, document.parts, action === 'file-preview')
    }
  }
}

export function pdfPreview(remember, openOriginal) {
  const preview = document.querySelector('#preview')
  let task
  let renderTask
  let serial = 0
  let pageNumber = 1
  let pdf
  let folderId
  let fileParts
  let mediaRevision = 0

  function abort() {
    serial++
    mediaRevision++
    renderTask?.cancel()
    renderTask = undefined
    task?.destroy().catch(() => {})
    task = undefined
    pdf = undefined
  }

  preview.addEventListener('close', abort)
  preview.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.action
    if (action === 'close-pdf') preview.close()
    if (action === 'pdf-previous' && pageNumber > 1) void paint(pageNumber - 1)
    if (action === 'pdf-next' && pageNumber < pdf?.numPages) void paint(pageNumber + 1)
    if (action === 'pdf-original') Promise.resolve(openOriginal(folderId, fileParts)).catch(error => toast(errorMessage(error)))
  })

  async function paint(number) {
    if (!pdf || !preview.open) return
    const current = ++mediaRevision
    renderTask?.cancel()
    pageNumber = number
    const previous = preview.querySelector('[data-action="pdf-previous"]')
    const next = preview.querySelector('[data-action="pdf-next"]')
    previous.disabled = pageNumber <= 1
    next.disabled = pageNumber >= pdf.numPages
    try {
      const page = await pdf.getPage(number)
      if (current !== mediaRevision || !preview.open) return
      const natural = page.getViewport({ scale: 1 })
      const canvasHost = preview.querySelector('.pdf-page')
      const scale = Math.min(1.6, (canvasHost.clientWidth - 34) / natural.width) * Math.min(devicePixelRatio, 2)
      const safeScale = Math.min(scale, 3400 / Math.max(natural.width, natural.height))
      if (!Number.isFinite(safeScale) || safeScale <= 0) throw new Error('Cannot display this PDF page.')
      const viewport = page.getViewport({ scale: safeScale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      canvas.setAttribute('aria-label', `PDF page ${number}`)
      canvasHost.replaceChildren(canvas)
      renderTask = page.render({ canvas, viewport })
      await renderTask.promise
      page.cleanup()
      if (current === mediaRevision && preview.open) {
        preview.querySelector('.pdf-status').textContent = `Page ${number} of ${pdf.numPages}`
      }
    } catch (error) {
      if (current === mediaRevision && preview.open) preview.querySelector('.pdf-status').textContent = errorMessage(error)
    }
  }

  return async (id, parts) => {
    abort()
    const opening = serial
    folderId = id
    fileParts = parts
    pageNumber = 1
    preview.innerHTML = `<div class="dialog-heading"><h2 id="pdf-title">${escape(parts.at(-1))}</h2>
      ${iconButton('Close preview', 'close-pdf', 'close')}</div>
      <div class="pdf-toolbar">${iconButton('Previous page', 'pdf-previous', 'left', { disabled: true })}
      <span class="pdf-status" role="status">Loading PDF…</span>${iconButton('Next page', 'pdf-next', 'right', { disabled: true })}
      ${button('Open original', 'pdf-original', { icon: 'external', className: 'secondary' })}</div>
      <div class="pdf-page"></div>`
    if (!preview.open) preview.showModal()
    try {
      const [pdfjs, bytes] = await Promise.all([import('/pdf/build/pdf.mjs'), api.pdf(id, parts)])
      if (opening !== serial || !preview.open) return
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('/pdf/build/pdf.worker.mjs', location.href).href
      const source = path => new URL(path, location.href).href
      task = pdfjs.getDocument({
        data: bytes, cMapUrl: source('/pdf/cmaps/'), cMapPacked: true,
        standardFontDataUrl: source('/pdf/standard_fonts/'), wasmUrl: source('/pdf/wasm/'),
        iccUrl: source('/pdf/iccs/'), enableXfa: false
      })
      pdf = await task.promise
      if (opening !== serial || !preview.open) return
      await paint(1)
      if (opening === serial && preview.open) await remember(id, parts)
    } catch (error) {
      if (opening === serial && preview.open) preview.querySelector('.pdf-status').textContent = errorMessage(error)
    }
  }
}
