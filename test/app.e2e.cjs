const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { _electron: electron } = require('playwright-core')
const { localDate } = require('../src/shared/dates.mjs')

function pdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 260 320] /Contents 4 0 R >>',
    '<< /Length 20 >>\nstream\n20 20 220 280 re S\nendstream'
  ]
  const offsets = []
  let p = '%PDF-1.4\n'
  for (const [index, object] of objects.entries()) {
    offsets.push(p.length)
    p += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  return Buffer.from(p + `xref\n0 5\n0000000000 65535 f \n${offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${p.length}\n%%EOF\n`)
}

test('Scholar V2 runs through onboarding, homework, files, appearance and restart', { timeout: 120000 }, async t => {
  const captureDirectory = process.env.SCHOLAR_QA_CAPTURE
  if (captureDirectory) await fs.mkdir(captureDirectory, { recursive: true })
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-e2e-'))
  const resources = path.join(dir, 'Resources fixture')
  const papers = path.join(resources, 'Past Papers')
  const share = path.join(dir, '..', path.basename(dir) + '.json')
  await fs.mkdir(papers, { recursive: true })
  await fs.writeFile(path.join(papers, 'Practice Exam.pdf'), pdf())
  await fs.writeFile(path.join(papers, 'Solutions.pdf'), pdf())
  let current
  t.after(async () => {
    await current?.close()
    await fs.rm(share, { force: true })
    await fs.rm(dir, { recursive: true, force: true })
  })
  async function start() {
    current = await electron.launch({
      executablePath: require('electron'), args: ['.'],
      env: { ...process.env, SCHOLAR_TEMP_PROFILE: dir },
      cwd: path.resolve(__dirname, '..')
    })
    const page = await current.firstWindow()
    page.setDefaultTimeout(10000)
    page.on('pageerror', error => t.diagnostic(error.message))
    return page
  }

  let page = await start()
  await page.getByRole('heading', { name: 'Make Scholar yours' }).waitFor()
  const templatePicker = page.getByLabel('Education template')
  const suggestions = page.locator('.template-subjects')
  const spacingBelowTemplate = () => page.locator('.template-picker').evaluate(picker =>
    picker.closest('fieldset').nextElementSibling.getBoundingClientRect().top - picker.getBoundingClientRect().bottom)
  const defaultSpacing = await spacingBelowTemplate()
  await templatePicker.selectOption('VCE')
  assert.equal(await templatePicker.inputValue(), 'VCE')
  assert.equal(await suggestions.count(), 0)
  assert.equal(await spacingBelowTemplate(), defaultSpacing)
  for (const template of ['HSC', 'IB']) {
    await templatePicker.selectOption(template)
    assert.equal(await templatePicker.inputValue(), template)
    assert.equal(await suggestions.count(), 0, template)
    assert.equal(await page.locator('.subject-chip').count(), 0)
    assert.equal(await spacingBelowTemplate(), defaultSpacing)
    await page.getByLabel('Subject name').fill('Independent study')
    await page.getByRole('button', { name: 'Add subject', exact: true }).click()
    const remove = page.getByRole('button', { name: 'Remove Independent study', exact: true })
    await remove.waitFor()
    await remove.click()
    await remove.waitFor({ state: 'detached' })
  }
  await page.getByLabel('Preferred name').fill('Sam')
  await page.getByLabel('Subject name').fill('Physics')
  await page.getByRole('button', { name: 'Add subject', exact: true }).click()
  await page.getByLabel('Subject name').fill('Literature')
  await page.keyboard.press('Enter')
  await page.locator('.onboarding-main select[name="mode"]').selectOption('dark')
  await page.getByRole('button', { name: 'Open Scholar' }).click()
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening), Sam/ }).waitFor()
  assert.deepEqual(await page.evaluate(async () =>
    (await window.scholar.load()).state.tabs.find(tab => tab.id === 'subjects').folders.map(folder => folder.name)),
  ['Physics', 'Literature'])
  assert.equal(await page.evaluate(() => typeof require), 'undefined')
  const footer = page.locator('.nav-bottom')
  const addTab = page.getByRole('navigation', { name: 'Workspace' }).getByRole('button', { name: 'Add tab', exact: true })
  const footerBounds = await footer.boundingBox()
  const addTabBounds = await addTab.boundingBox()
  const dividerGap = footerBounds.y - (addTabBounds.y + addTabBounds.height)
  const rightInset = footerBounds.x + footerBounds.width - (addTabBounds.x + addTabBounds.width)
  assert.ok(dividerGap >= 0 && dividerGap <= 8, 'Add tab sits directly above the footer divider')
  assert.ok(rightInset >= 0 && rightInset <= 8, 'Add tab is right-aligned')
  assert.deepEqual(await footer.getByRole('button').allTextContents().then(labels => labels.map(label => label.trim())), ['To-Do', 'Settings'])
  await page.evaluate(async () => {
    const { state } = await window.scholar.load()
    const tab = state.tabs.find(tab => tab.id === 'subjects')
    const physics = tab.folders.find(folder => folder.name === 'Physics')
    await window.scholar.change('folder.save', { ...physics, tabId: tab.id, icon: 'flask' })
  })
  await page.reload()
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening), Sam/ }).waitFor()
  const dashboardFolder = page.locator('.folder-card').filter({ hasText: 'Physics' }).locator('.item-icon')
  const sidebarFolder = page.locator('.nav-child').filter({ hasText: 'Physics' }).locator('.item-icon')
  const filledFolderPath = await dashboardFolder.locator('svg path').getAttribute('d')
  assert.equal(await dashboardFolder.locator('svg path').getAttribute('fill'), 'currentColor')
  assert.equal(await sidebarFolder.locator('svg path').getAttribute('d'), filledFolderPath)
  assert.equal(await dashboardFolder.evaluate(icon => getComputedStyle(icon).backgroundColor), 'rgba(0, 0, 0, 0)')
  const folderIconStyle = icon => {
    const svg = icon.querySelector('svg')
    const { width, height } = svg.getBoundingClientRect()
    return { path: svg.querySelector('path').getAttribute('d'), width, height,
      color: getComputedStyle(icon).color, background: getComputedStyle(icon).backgroundColor }
  }
  const dashboardIcon = await dashboardFolder.evaluate(folderIconStyle)
  await page.getByRole('button', { name: 'All subjects', exact: true }).click()
  const organiserFolder = page.locator('.organiser-target').filter({ hasText: 'Physics' }).locator('.item-icon')
  assert.deepEqual(await organiserFolder.evaluate(folderIconStyle), dashboardIcon)
  await page.locator('.organiser-target').filter({ hasText: 'Physics' }).click()
  await page.getByRole('heading', { name: 'Physics', exact: true }).waitFor()
  assert.equal(await page.locator('.page-item-icon svg path').getAttribute('d'), filledFolderPath)
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('button', { name: /^Home$/i }).click()
  await page.getByText('Homework due appears here.', { exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Today’s Homework' }).waitFor()
  assert.equal(await page.locator('.nav-child [aria-expanded], .nav-folder-shortcuts').count(), 0)
  const homeworkNav = page.getByRole('navigation', { name: 'Workspace' })
  await homeworkNav.getByRole('button', { name: 'Upcoming', exact: true }).click()
  await page.locator('#homework-results').waitFor()
  assert.equal(await page.locator('.segmented [aria-pressed="true"]').textContent().then(t => t.trim()), 'Upcoming')
  await homeworkNav.getByRole('button', { name: /^Home$/i }).click()
  const resizer = page.getByRole('separator', { name: 'Resize academic overview' })
  const initialDivider = await resizer.elementHandle()
  await resizer.focus()
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(node => !node.isConnected, initialDivider)
  await page.waitForFunction(async () => (await window.scholar.load()).state.dashboard.panelWidth === 322)
  const divider = await resizer.boundingBox()
  assert.ok(divider, 'the wide dashboard displays its resize handle')
  await page.mouse.move(divider.x + divider.width / 2, divider.y + 35)
  await page.mouse.down()
  await page.mouse.move(divider.x + divider.width / 2 - 30, divider.y + 35, { steps: 5 })
  await page.mouse.up()
  await page.waitForFunction(async () => (await window.scholar.load()).state.dashboard.panelWidth === 352)
  await page.getByRole('button', { name: 'New homework', exact: true }).click()
  const addHomework = page.getByRole('button', { name: 'Add Homework', exact: true })
  await addHomework.waitFor()
  assert.equal(await addHomework.isDisabled(), true)
  assert.equal(await page.getByRole('checkbox', { name: 'Completed', exact: true }).isChecked(), false)
  if (captureDirectory) await page.screenshot({ path: path.join(captureDirectory, 'homework-editor.png') })
  await page.getByLabel('Title', { exact: true }).fill('Lab report')
  await page.getByLabel('Subject', { exact: true }).selectOption({ label: 'Physics' })
  await page.getByLabel('Priority').selectOption('high')
  await page.getByLabel('Description').fill('Include the uncertainty calculation.')
  const futureDate = new Date()
  futureDate.setDate(futureDate.getDate() + 21)
  await page.getByLabel('Due date', { exact: true }).fill(localDate(futureDate))
  await page.getByRole('button', { name: 'Add Homework' }).click()
  const upcomingDeadlines = page.locator('.dashboard-main .section').filter({
    has: page.getByRole('heading', { name: 'Upcoming Deadlines', exact: true })
  })
  await upcomingDeadlines.getByRole('button', { name: 'Lab report', exact: true }).waitFor()
  await page.getByRole('navigation').getByRole('button', { name: 'All Homework', exact: true }).click()
  await page.getByText('Lab report', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Information for Lab report' }).click()
  await page.getByText('Include the uncertainty calculation.').waitFor()
  assert.equal(await page.locator('.info-meta > span').first().locator('svg path').getAttribute('d'), filledFolderPath)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Edit homework Lab report' }).click()
  const due = page.getByLabel('Due date', { exact: true })
  const calendarTrigger = page.getByRole('button', { name: 'Open due date calendar' })
  const calendar = page.getByRole('dialog', { name: 'Due date calendar' })
  await due.fill('2026-12-31')
  await calendarTrigger.click()
  await calendar.getByRole('button', { name: 'Next month' }).click()
  assert.equal(await calendar.getByLabel('Month', { exact: true }).inputValue(), '0')
  assert.equal(await calendar.getByLabel('Year').inputValue(), '2027')
  await calendar.getByRole('button', { name: 'Today', exact: true }).click()
  assert.notEqual(await due.inputValue(), '')
  await calendarTrigger.click()
  await calendar.getByRole('button', { name: 'Clear', exact: true }).click()
  assert.equal(await due.inputValue(), '')
  await due.fill('2027-02-24')
  await calendarTrigger.click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  assert.equal(await due.inputValue(), '2027-02-25')
  await calendarTrigger.click()
  assert.equal(await calendar.locator('[aria-selected="true"] button').getAttribute('data-due-value'), '2027-02-25')
  await page.keyboard.press('Escape')
  await calendar.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Save homework' }).click()
  await page.getByText(/25 Feb 2027/).waitFor()

  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Add tab' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Tutoring')
  await page.getByRole('button', { name: 'Save tab' }).click()
  await nav.getByRole('button', { name: 'Tutoring', exact: true }).click({ button: 'right' })
  await page.getByRole('button', { name: 'Edit tab', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Tutorials')
  await page.getByRole('button', { name: 'Save tab' }).click()
  await nav.getByRole('button', { name: 'Tutorials', exact: true }).click({ button: 'right' })
  await page.getByRole('button', { name: 'Move up', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('[data-tab-order]')?.dataset.tabOrder === 'Tutorials')
  assert.deepEqual(await page.locator('[data-tab-order]').evaluateAll(nodes => nodes.map(node => node.dataset.tabOrder)), ['Tutorials', 'Subjects'])
  const tutorialsTab = nav.locator('[data-tab-order="Tutorials"] .nav-parent')
  const subjectsTab = nav.locator('[data-tab-order="Subjects"] .nav-parent')
  await subjectsTab.dragTo(tutorialsTab)
  await page.waitForFunction(() => document.querySelector('[data-tab-order]')?.dataset.tabOrder === 'Subjects')
  await tutorialsTab.dragTo(subjectsTab)
  await page.waitForFunction(() => document.querySelector('[data-tab-order]')?.dataset.tabOrder === 'Tutorials')

  const physics = nav.locator('[data-drag-kind="folder"]').filter({ has: page.getByRole('button', { name: 'Physics', exact: true }) })
  const literature = nav.locator('[data-drag-kind="folder"]').filter({ has: page.getByRole('button', { name: 'Literature', exact: true }) })
  await literature.dragTo(physics)
  await page.waitForFunction(async () => (await window.scholar.load()).state.tabs.find(tab => tab.id === 'subjects').folders[0].name === 'Literature')
  await nav.getByRole('button', { name: 'Physics', exact: true }).click()
  await page.getByRole('button', { name: 'Edit subject' }).click()
  const folderEditor = page.getByRole('dialog')
  await folderEditor.getByText('Accent colour', { exact: true }).click()
  const swatches = folderEditor.getByRole('group', { name: 'Standard colours' })
  assert.ok(await swatches.getByRole('radio').count() >= 80)
  await folderEditor.getByLabel('Name', { exact: true }).fill('Unsaved name')
  await swatches.getByRole('radio', { name: '#000000', exact: true }).check()
  await page.waitForFunction(() => document.querySelector('.page-item-icon')?.dataset.color === '#000000')
  await folderEditor.getByRole('button', { name: 'Use default colour', exact: true }).click()
  await page.waitForFunction(async () => (await window.scholar.load()).state.tabs.find(tab => tab.id === 'subjects').folders.find(folder => folder.name === 'Physics').color === '')
  await swatches.getByRole('radio', { name: '#F4A4A4', exact: true }).check()
  await page.waitForFunction(() => document.querySelector('.page-item-icon')?.dataset.color === '#F4A4A4')
  await folderEditor.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('heading', { name: 'Physics', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Edit subject' }).click()
  await folderEditor.getByText('Accent colour', { exact: true }).click()
  assert.equal(await swatches.getByRole('radio', { name: '#F4A4A4', exact: true }).isChecked(), true)
  if (captureDirectory) await page.screenshot({ path: path.join(captureDirectory, 'folder-colours-dark.png') })
  await page.getByLabel('Name', { exact: true }).fill('Physical Science')
  await page.getByLabel('Subheading', { exact: true }).fill('Year 11')
  await page.getByRole('button', { name: 'Save subject' }).click()
  await page.getByRole('heading', { name: 'Physical Science' }).waitFor()
  await page.getByText('Lab report', { exact: true }).waitFor()

  await current.evaluate(({ dialog }, root) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] })
  }, resources)
  await page.getByRole('button', { name: 'Resources', exact: true }).last().click()
  await page.getByRole('button', { name: 'Connect folder', exact: true }).click()
  await page.getByRole('button', { name: 'Past Papers', exact: true }).last().click()
  await page.getByRole('button', { name: 'Preview Practice Exam.pdf' }).click()
  try {
    await page.getByText('Page 1 of 1', { exact: true }).waitFor()
  } catch (error) {
    t.diagnostic('PDF status: ' + await page.locator('.pdf-status').textContent())
    throw error
  }
  assert.ok((await page.locator('canvas').getAttribute('width')) > 200)
  await page.keyboard.press('Escape')
  const file = path.join(papers, '2027 Notes.txt')
  await fs.writeFile(file, 'new')
  await page.getByText('2027 Notes.txt', { exact: true }).waitFor()
  await fs.appendFile(file, ' material')
  await page.getByText('12 B', { exact: true }).waitFor()
  await fs.rename(file, path.join(papers, 'Renamed Notes.txt'))
  await page.getByText('Renamed Notes.txt', { exact: true }).waitFor()
  await fs.rm(path.join(papers, 'Renamed Notes.txt'))
  await page.getByText('Renamed Notes.txt', { exact: true }).waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Preview Solutions.pdf' }).click()
  await page.getByText('Page 1 of 1', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await nav.getByRole('button', { name: 'Home', exact: true }).click()
  const recentRows = page.locator('.recent-row')
  await recentRows.first().filter({ hasText: 'Solutions.pdf' }).waitFor()
  assert.equal(await recentRows.count(), 2)
  await recentRows.filter({ hasText: 'Practice Exam.pdf' }).click()
  await page.getByRole('heading', { name: 'Practice Exam.pdf', exact: true }).waitFor()
  await page.getByText('Page 1 of 1', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await recentRows.first().filter({ hasText: 'Practice Exam.pdf' }).waitFor()
  await recentRows.filter({ hasText: 'Solutions.pdf' }).click()
  await page.getByRole('heading', { name: 'Solutions.pdf', exact: true }).waitFor()
  await page.getByText('Page 1 of 1', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await recentRows.first().filter({ hasText: 'Solutions.pdf' }).waitFor()

  await nav.getByRole('button', { name: 'To-Do', exact: true }).click()
  await page.getByRole('textbox', { name: 'New to-do' }).fill('Return library book')
  await page.getByRole('button', { name: 'Add task', exact: true }).click()
  await page.getByRole('button', { name: 'Complete Return library book', exact: true }).click()
  await page.getByRole('heading', { name: 'Completed' }).waitFor()

  await nav.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('radio', { name: 'Light', exact: true }).check()
  await page.waitForFunction(() => document.documentElement.dataset.scheme === 'light')
  const appearance = page.locator('.settings-section').filter({ has: page.getByRole('heading', { name: 'Appearance', exact: true }) })
  assert.equal(await appearance.getByRole('radio').count(), 3)
  assert.equal(await page.getByRole('slider').count(), 0)
  assert.equal(await page.getByText('Glass intensity', { exact: true }).count(), 0)
  assert.equal(await page.locator('#about .about-row').innerText(), 'Scholar - Version 1.2.1')
  await current.evaluate(({ dialog }, target) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: target })
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
  }, share)
  await page.getByRole('button', { name: 'Export configuration' }).click()
  await page.getByText('Configuration exported.').waitFor()
  const exported = await fs.readFile(share, 'utf8')
  assert.doesNotMatch(exported, /Sam|Lab report|Resources fixture/)
  const shared = JSON.parse(exported)
  shared.tabs.find(tab => !tab.primary).name = 'Essay group'
  const sharedSubjects = shared.tabs.find(tab => tab.primary)
  sharedSubjects.folders[0].name = 'History'
  sharedSubjects.folders.pop()
  await fs.writeFile(share, JSON.stringify(shared))
  await page.getByRole('button', { name: 'Import configuration' }).click()
  await page.getByRole('heading', { name: 'Preview configuration' }).waitFor()
  await page.getByRole('button', { name: 'Add configuration' }).click()
  await page.getByText('Configuration added.').waitFor()

  await current.close()
  current = undefined
  page = await start()
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening), Sam/ }).waitFor()
  assert.equal(await page.locator('html').getAttribute('data-scheme'), 'light')
  const persisted = JSON.parse(await fs.readFile(path.join(dir, 'workspace.json'), 'utf8'))
  assert.deepEqual(persisted.appearance, { theme: 'classic', mode: 'light' })
  assert.equal(persisted.tabs.find(tab => tab.id === 'subjects').folders.find(folder => folder.name === 'Physical Science').color, '#F4A4A4')
  assert.equal(persisted.dashboard.panelWidth, 352)
  assert.ok(persisted.todos[0].completedAt)
  assert.equal(persisted.tabs[0].name, 'Tutorials')
  assert.equal(persisted.tabs.at(-1).name, 'Essay group')
  assert.equal(persisted.tabs[1].folders.at(-1).name, 'History')
  assert.equal(persisted.tabs[1].folders.find(folder => folder.connection)?.subtitle, 'Year 11')
  assert.equal(persisted.homework[0].due, '2027-02-25')
  assert.equal(persisted.recent[0].parts.at(-1), 'Solutions.pdf')
  const restoredNav = page.getByRole('navigation', { name: 'Workspace' })
  await restoredNav.getByRole('button', { name: 'Physical Science', exact: true }).click()
  assert.equal(await page.locator('.page-item-icon').getAttribute('data-color'), '#F4A4A4')
  await page.getByRole('button', { name: 'Edit subject', exact: true }).click()
  const lightEditor = page.getByRole('dialog')
  await lightEditor.getByText('Accent colour', { exact: true }).click()
  if (captureDirectory) await page.screenshot({ path: path.join(captureDirectory, 'folder-colours-light.png') })
  await lightEditor.getByLabel('Custom colour', { exact: true }).fill('#4b6381')
  await page.waitForFunction(() => document.querySelector('.page-item-icon')?.dataset.color?.toUpperCase() === '#4B6381')
  await lightEditor.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Past Papers', exact: true }).last().click()
  await page.getByRole('button', { name: 'Preview Practice Exam.pdf' }).waitFor()
  await restoredNav.getByRole('button', { name: 'Home', exact: true }).click()
  if (captureDirectory) {
    await page.screenshot({ path: path.join(captureDirectory, 'home-light.png') })
    await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click()
    await page.getByRole('radio', { name: 'Dark', exact: true }).check()
    await page.screenshot({ path: path.join(captureDirectory, 'settings-dark.png') })
    await page.getByRole('navigation').getByRole('button', { name: 'Home', exact: true }).click()
    await page.screenshot({ path: path.join(captureDirectory, 'home-dark.png') })
    await current.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(780, 620))
    await page.locator('#dashboard-resizer').waitFor({ state: 'hidden' })
    await page.screenshot({ path: path.join(captureDirectory, 'home-compact-dark.png') })
  }
  const metrics = await current.evaluate(({ app }) => app.getAppMetrics().map(process => ({
    type: process.type, workingSetMiB: Math.round(process.memory.workingSetSize / 1024)
  })))
  t.diagnostic(JSON.stringify(metrics))
})

test('the original six palettes work in both modes and persist before first paint', { timeout: 120000 }, async t => {
  const { themes } = require('../src/shared/themes.mjs')
  const { initialState } = require('../src/core/model.cjs')
  const captureDirectory = process.env.SCHOLAR_THEME_CAPTURE
  if (captureDirectory) await fs.mkdir(captureDirectory, { recursive: true })
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-e2e-themes-'))
  await fs.writeFile(path.join(dir, 'Lecture.pdf'), pdf())
  const previousWorkspace = { ...initialState(), appearance: { theme: 'ocean' } }
  await fs.writeFile(path.join(dir, 'workspace.json'), JSON.stringify(previousWorkspace))

  let current
  t.after(async () => {
    await current?.close()
    await fs.rm(dir, { recursive: true, force: true })
  })

  async function start() {
    current = await electron.launch({
      executablePath: require('electron'), args: ['.'],
      env: { ...process.env, SCHOLAR_TEMP_PROFILE: dir },
      cwd: path.resolve(__dirname, '..')
    })
    const page = await current.firstWindow()
    page.setDefaultTimeout(6000)
    page.on('pageerror', error => t.diagnostic(error.message))
    return page
  }

  let page = await start()
  await page.getByRole('heading', { name: 'Make Scholar yours' }).waitFor()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'classic')
  assert.equal(await page.locator('html').getAttribute('data-scheme'), 'dark')
  const template = page.getByLabel('Education template')
  await template.selectOption('HSC')
  await page.locator('.onboarding-main select[name="mode"]').selectOption('light')
  assert.equal(await template.inputValue(), 'HSC')
  assert.equal(await page.locator('html').getAttribute('data-scheme'), 'light')
  await page.getByLabel('Preferred name').fill('Theme QA')
  await page.getByLabel('Subject name').fill('Chemistry')
  await page.getByRole('button', { name: 'Add subject', exact: true }).click()
  await page.getByRole('button', { name: 'Open Scholar' }).click()
  await page.getByRole('heading', { name: /Theme QA/ }).waitFor()

  const goto = name => page.getByRole('navigation', { name: 'Workspace' }).getByRole('button', { name, exact: true }).click()
  const selectCard = name => page.getByRole('button', { name, exact: true })
  const mode = name => page.getByRole('radio', { name, exact: true })
  const appearance = () => page.evaluate(async () => (await window.scholar.load()).state.appearance)
  const rgb = hex => 'rgb(' + [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16)).join(', ') + ')'

  const assertTodoColour = colour => page.waitForFunction(expected =>
    getComputedStyle(document.querySelector('.todo-nav .status-dot')).backgroundColor === expected, rgb(colour))
  const verifyFolderColour = async (colour, exact = true) => {
    await goto('Home')
    const sidebarIcon = page.locator('.nav-child .item-icon')
    const checkIcon = async icon => {
      assert.equal(await icon.getAttribute('data-color'), colour)
      const style = await icon.evaluate(el => ({ filter: getComputedStyle(el).filter, colour: getComputedStyle(el).color }))
      assert.equal(style.filter, 'none')
      if (exact) assert.equal(style.colour, rgb(colour))
    }
    await checkIcon(sidebarIcon)
    await checkIcon(page.locator('.folder-card .item-icon'))
    await page.getByRole('button', { name: 'All subjects', exact: true }).click()
    await checkIcon(page.locator('.organiser-target .item-icon'))
  }

  await current.evaluate(({ dialog }, root) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] })
  }, dir)
  await goto('Chemistry')
  await page.getByRole('button', { name: 'Resources', exact: true }).click()
  await page.getByRole('button', { name: 'Connect folder', exact: true }).click()
  await page.getByRole('button', { name: 'Preview Lecture.pdf', exact: true }).waitFor()
  await goto('Settings')
  const cards = page.getByRole('group', { name: 'Themes' }).getByRole('button')
  assert.deepEqual(await cards.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))),
    themes.map(theme => theme.name))
  assert.match(await page.locator('.theme-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns), /^(\S+\s){2}\S+$/)
  if (captureDirectory) {
    await mode('Dark').check()
    await page.locator('.themes-gallery').screenshot({ path: path.join(captureDirectory, 'selector-dark.png') })
  }

  for (const scheme of ['light', 'dark']) {
    const label = scheme[0].toUpperCase() + scheme.slice(1)
    for (const theme of themes) {
      const { id, name } = theme
      const palette = theme[scheme]
      await goto('Settings')
      await mode(label).check()
      const immediate = await selectCard(name).evaluate(button => {
        button.click()
        const root = document.documentElement
        const get = (el, property) => getComputedStyle(el)[property]
        return {
          id: root.dataset.theme, scheme: root.dataset.scheme,
          active: button.getAttribute('aria-pressed'), connected: button.isConnected,
          canvas: get(button.querySelector('.theme-preview'), 'backgroundColor'),
          sidebar: get(button.querySelector('.theme-preview-sidebar'), 'backgroundColor'),
          folders: [...button.querySelectorAll('.theme-preview-folders i')].map(chip => get(chip, 'backgroundColor'))
        }
      })
      assert.deepEqual(immediate, { id, scheme, active: 'true', connected: true,
        canvas: rgb(palette.canvas), sidebar: rgb(palette.sidebar),
        folders: ['yellow', 'blue', 'green', 'red'].map(accent => rgb(palette.folders[accent]))
      }, name + ' ' + label)
      assert.equal(await page.locator('.theme-card[aria-pressed="true"]').count(), 1)
      const iconStyle = await page.locator('#about img').evaluate(image => {
        const { filter, opacity, objectFit } = getComputedStyle(image)
        return { source: image.getAttribute('src'), filter, opacity, objectFit }
      })
      assert.deepEqual(iconStyle, { source: '/assets/scholar.png', filter: 'none', opacity: '1', objectFit: 'contain' })
      if (captureDirectory && id === 'purple' && scheme === 'light') {
        await page.locator('.theme-settings').screenshot({ path: path.join(captureDirectory, 'selector-light.png') })
      }

      await goto('To-Do')
      const clearColour = scheme === 'dark' ? '#83CC99' : '#277943'
      const pendingColour = scheme === 'dark' ? '#FF9D9E' : '#AD2E40'
      await assertTodoColour(clearColour)
      await page.getByRole('textbox', { name: 'New to-do' }).fill('Status test')
      await page.getByRole('button', { name: 'Add task', exact: true }).click()
      await assertTodoColour(pendingColour)
      await page.getByRole('button', { name: 'Complete Status test' }).click()
      await assertTodoColour(clearColour)
      await page.getByRole('button', { name: 'Reopen Status test' }).click()
      await assertTodoColour(pendingColour)
      await page.getByRole('button', { name: 'Delete Status test' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
      await assertTodoColour(clearColour)

      await goto('Home')
      assert.equal(await page.locator('.main-scroll').evaluate(el => getComputedStyle(el).backgroundColor), rgb(palette.canvas))
      assert.equal(await page.locator('.sidebar').evaluate(el => getComputedStyle(el).backgroundColor), rgb(palette.sidebar))
      assert.equal(await page.locator('.brand-book').evaluate(el => getComputedStyle(el).color), rgb(palette.accent))
      const dashboardFolder = page.locator('.folder-card .item-icon')
      assert.equal(await dashboardFolder.evaluate(el => getComputedStyle(el).color), rgb(palette.folders.green))
      await page.getByRole('button', { name: 'All subjects', exact: true }).click()
      assert.equal(await page.locator('.organiser-target .item-icon').evaluate(el => getComputedStyle(el).color), rgb(palette.folders.green))
      await goto('All Homework')
      assert.equal(await page.locator('#homework-search').evaluate(el => getComputedStyle(el).backgroundColor), rgb(palette.surface))
      await page.getByRole('button', { name: 'New homework', exact: true }).click()
      const editor = page.locator('#editor')
      assert.equal(await editor.evaluate(el => getComputedStyle(el).color), rgb(palette.ink))
      await page.getByRole('button', { name: 'Open due date calendar' }).click()
      const picker = page.getByRole('dialog', { name: 'Due date calendar' })
      assert.equal(await picker.evaluate(el => getComputedStyle(el).backgroundColor), rgb(palette.surface))
      assert.equal(await picker.locator('[aria-current="date"]').count(), 1)
      assert.equal(await picker.locator('[aria-selected="true"] button').evaluate(el => getComputedStyle(el).backgroundColor), rgb(palette.action))
      if (captureDirectory && id === 'classic') {
        await page.screenshot({ path: path.join(captureDirectory, 'calendar-' + scheme + '.png') })
      }
      await page.keyboard.press('Escape')
      await picker.waitFor({ state: 'hidden' })
      await page.keyboard.press('Escape')
      await goto('Chemistry')
      await page.getByRole('button', { name: 'Notes', exact: true }).click()
      await page.getByRole('button', { name: 'Add note', exact: true }).click()
      assert.equal(await editor.locator('textarea').evaluate(el => getComputedStyle(el).backgroundColor), rgb(palette.surface))
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Resources', exact: true }).click()
      await page.getByRole('button', { name: 'Preview Lecture.pdf', exact: true }).click()
      await page.getByText('Page 1 of 1', { exact: true }).waitFor()
      assert.equal(await page.locator('#preview').evaluate(el => getComputedStyle(el).color), rgb(palette.ink))
      await page.keyboard.press('Escape')
    }
  }

  const folderColour = '#F4A4A4'
  await page.evaluate(colour => window.scholar.change('tab.save', { name: 'Colour scope check', color: colour }), folderColour)
  await page.reload()
  for (const [scheme, colour] of [['Light', '#000000'], ['Dark', folderColour]]) {
    await goto('Settings')
    await selectCard('Monochrome').click()
    await mode(scheme).check()
    await goto('Chemistry')
    await page.getByRole('button', { name: 'Edit subject' }).click()
    const editor = page.getByRole('dialog')
    await editor.getByText('Accent colour', { exact: true }).click()
    const swatches = editor.getByRole('group', { name: 'Standard colours' })
    assert.equal(await swatches.getByRole('radio').count(), 96)
    await swatches.getByRole('radio', { name: colour, exact: true }).check()
    await page.waitForFunction(value => document.querySelector('.page-item-icon').dataset.color === value, colour)
    await editor.getByRole('button', { name: 'Cancel', exact: true }).click()
    await verifyFolderColour(colour)
    if (scheme === 'Dark') {
      const tabIcon = page.locator('.nav-parent').filter({ hasText: 'Colour scope check' }).locator('.item-icon')
      assert.equal(await tabIcon.evaluate(el => getComputedStyle(el).filter), 'grayscale(1)')
    }
  }
  await goto('Settings')
  await mode('Light').check()
  await verifyFolderColour(folderColour)

  await goto('Settings')
  await selectCard('Purple').click()
  await mode('Light').check()
  assert.equal(await selectCard('Purple').getAttribute('aria-pressed'), 'true')
  await mode('System').check()
  await page.evaluate(async () => {
    const deadline = performance.now() + 5000
    while ((await window.scholar.load()).state.appearance.mode !== 'system') {
      if (performance.now() > deadline) throw new Error('System mode was not stored')
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  })
  await page.waitForFunction(() => document.documentElement.dataset.scheme ===
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  assert.deepEqual(await appearance(), { theme: 'purple', mode: 'system' })
  await page.evaluate(() => {
    document.querySelector('[data-theme-option="green"]').click()
    document.querySelector('[name="appearance-mode"][value="dark"]').click()
    if (document.documentElement.dataset.theme !== 'green' || document.documentElement.dataset.scheme !== 'dark') {
      throw new Error('Theme and appearance should switch in the same task')
    }
  })
  await current.close()
  current = undefined
  page = await start()
  await page.getByRole('heading', { name: /Theme QA/ }).waitFor()
  assert.deepEqual(await appearance(), { theme: 'green', mode: 'dark' })
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'green')
  assert.equal(await page.locator('html').getAttribute('data-scheme'), 'dark')
  const initialHTML = await page.evaluate(() => fetch('/').then(response => response.text()))
  assert.match(initialHTML, /<html lang="en-AU" data-theme="green" data-scheme="dark">/)
  await verifyFolderColour(folderColour, false)
  await goto('Settings')
  await selectCard('Monochrome').click()
  await verifyFolderColour(folderColour)
  await goto('Settings')
  await selectCard('Green').click()
  await page.evaluate(async () => {
    const deadline = performance.now() + 5000
    while ((await window.scholar.load()).state.appearance.theme !== 'green') {
      if (performance.now() > deadline) throw new Error('Green theme was not stored')
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  })
  await goto('Settings')
  assert.equal(await selectCard('Green').getAttribute('aria-pressed'), 'true')
  assert.equal(await mode('Dark').isChecked(), true)

  await page.route('**/ui/app.mjs', request => request.abort())
  await page.reload()
  assert.equal(await page.locator('#app').textContent(), '')
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor),
    rgb(themes.find(theme => theme.id === 'green').dark.canvas))
})

test('Home shows every future deadline and the same empty state in every theme', { timeout: 60000 }, async t => {
  const { initialState, update } = require('../src/core/model.cjs')
  const { themes, appearanceModes } = require('../src/shared/themes.mjs')
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'scholar-e2e-deadlines-'))
  let running
  t.after(async () => {
    await running?.close()
    await fs.rm(profile, { recursive: true, force: true })
  })

  const state = initialState()
  update(state, 'onboard', { name: 'Sam' })
  const futureDate = new Date()
  futureDate.setDate(futureDate.getDate() + 45)
  update(state, 'homework.save', { title: 'Research project', due: localDate(futureDate), completed: true })
  await fs.writeFile(path.join(profile, 'workspace.json'), JSON.stringify(state))
  running = await electron.launch({
    executablePath: require('electron'), args: ['.'],
    env: { ...process.env, SCHOLAR_TEMP_PROFILE: profile }, cwd: path.resolve(__dirname, '..')
  })

  const page = await running.firstWindow()
  page.setDefaultTimeout(5000)
  const section = page.locator('.dashboard-main .section').filter({
    has: page.getByRole('heading', { name: 'Upcoming Deadlines', exact: true })
  })
  const emptyMessage = section.getByText('Homework due appears here.', { exact: true })
  const futureHomework = section.getByRole('button', { name: 'Research project', exact: true })
  const modes = appearanceModes.filter(mode => mode !== 'system')

  for (const { id } of themes) {
    for (const mode of modes) {
      const appearance = { theme: id, mode }
      await page.evaluate(appearance => window.scholar.change('appearance', appearance), appearance)
      await page.reload()
      await page.waitForFunction(({ theme, mode }) =>
        document.documentElement.dataset.theme === theme &&
        document.documentElement.dataset.scheme === mode, appearance)
      await emptyMessage.waitFor()

      await page.evaluate(id => window.scholar.change('homework.toggle', { id }), state.homework[0].id)
      await page.reload()
      await futureHomework.waitFor()
      await section.getByRole('button', { name: 'Complete Research project', exact: true }).click()
      await emptyMessage.waitFor()
      t.diagnostic(id + ' ' + mode)
    }
  }
})
