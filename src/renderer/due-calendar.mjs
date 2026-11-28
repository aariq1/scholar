import { localDate } from '/shared/dates.mjs'
import { escape, icon } from '/ui/ui.mjs'

const monthFormat = new Intl.DateTimeFormat('en-AU', { month: 'long' })
const fullDate = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function date(year, month, day) {
  const value = new Date(2000, 0, 1, 12)
  value.setFullYear(year, month, day)
  return value
}

const dateKey = value => localDate(value).padStart(10, '0')
const inRange = value => value.getFullYear() >= 1 && value.getFullYear() <= 9999

export function dueDateField(value) {
  return `<div class="due-field">
    <label for="homework-due">Due date</label>
    <div class="due-control">
      <input id="homework-due" name="due" type="date" value="${escape(value)}">
      <button type="button" class="due-trigger" aria-label="Open due date calendar" aria-expanded="false"
        aria-controls="due-calendar">${icon('calendar')}</button>
    </div>
    <div id="due-calendar" class="due-calendar" popover aria-label="Due date calendar" role="dialog">
      <div class="due-calendar-header">
        <button type="button" data-month-step="-1" aria-label="Previous month">${icon('left')}</button>
        <select aria-label="Month">${Array.from({ length: 12 }, (_, i) =>
          `<option value="${i}">${monthFormat.format(date(2000, i, 1))}</option>`).join('')}</select>
        <input aria-label="Year" form="calendar-controls" type="number" min="1" max="9999" step="1">
        <button type="button" data-month-step="1" aria-label="Next month">${icon('right')}</button>
      </div>
      <table role="grid" aria-label="Calendar days">
        <thead><tr>${weekdays.map(day => `<th scope="col">${day}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table>
      <div class="due-calendar-footer">
        <button type="button" data-due-value="">Clear</button>
        <button type="button" data-due-today>Today</button>
      </div>
    </div>
  </div>`
}

export function bindDueCalendar(field) {
  const input = field.querySelector('[name="due"]')
  const trigger = field.querySelector('.due-trigger')
  const panel = field.querySelector('.due-calendar')
  const monthSelect = panel.querySelector('select')
  const yearInput = panel.querySelector('input')
  const grid = panel.querySelector('tbody')
  const previous = panel.querySelector('[data-month-step="-1"]')
  const next = panel.querySelector('[data-month-step="1"]')
  let activeDate

  function render(focusDay = false) {
    const year = activeDate.getFullYear()
    const month = activeDate.getMonth()
    const offset = (date(year, month, 1).getDay() + 6) % 7
    const today = localDate()
    monthSelect.value = month
    yearInput.value = year
    previous.disabled = year === 1 && month === 0
    next.disabled = year === 9999 && month === 11
    grid.innerHTML = Array.from({ length: 6 }, (_, week) => '<tr>' +
      Array.from({ length: 7 }, (_, column) => {
        const day = date(year, month, week * 7 + column + 1 - offset)
        if (!inRange(day)) return '<td></td>'
        const key = dateKey(day)
        return `<td aria-selected="${key === input.value}"><button type="button" data-due-value="${key}"
          class="${day.getMonth() === month ? '' : 'outside-month'}"
          tabindex="${key === dateKey(activeDate) ? 0 : -1}" aria-label="${fullDate.format(day)}"
          ${key === today ? 'aria-current="date"' : ''}>${day.getDate()}</button></td>`
      }).join('') + '</tr>').join('')
    if (focusDay) grid.querySelector('[tabindex="0"]').focus({ preventScroll: true })
  }

  function moveMonth(month, year = activeDate.getFullYear(), focusDay = false) {
    const first = date(year, month, 1)
    if (!inRange(first)) return
    const lastDay = date(year, month + 1, 0).getDate()
    activeDate = date(year, month, Math.min(activeDate.getDate(), lastDay))
    render(focusDay)
  }

  function open() {
    const parts = input.value.split('-').map(Number)
    activeDate = input.value ? date(parts[0], parts[1] - 1, parts[2]) : new Date()
    if (!inRange(activeDate)) activeDate = new Date()
    render()
    panel.showPopover({ source: trigger })
    const bounds = input.getBoundingClientRect()
    const { width, height } = panel.getBoundingClientRect()
    const left = Math.max(8, Math.min(bounds.left, innerWidth - width - 8))
    const below = bounds.bottom + 6
    const top = below + height <= innerHeight - 8 ? below : Math.max(8, bounds.top - height - 6)
    panel.style.left = left + 'px'
    panel.style.top = top + 'px'
    grid.querySelector('[tabindex="0"]').focus({ preventScroll: true })
  }

  function close() {
    panel.hidePopover()
    trigger.focus({ preventScroll: true })
  }

  trigger.addEventListener('click', () => panel.matches(':popover-open') ? close() : open())
  panel.addEventListener('toggle', event => trigger.setAttribute('aria-expanded', String(event.newState === 'open')))
  input.addEventListener('keydown', event => {
    if ((event.altKey && event.key === 'ArrowDown') || event.key === 'F4') {
      event.preventDefault()
      if (!panel.matches(':popover-open')) open()
    }
  })
  panel.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.dataset.monthStep) {
      moveMonth(activeDate.getMonth() + Number(button.dataset.monthStep))
      if (button.disabled) monthSelect.focus()
      return
    }
    input.value = button.hasAttribute('data-due-today') ? localDate() : button.dataset.dueValue
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    close()
  })
  monthSelect.addEventListener('change', () => moveMonth(Number(monthSelect.value)))
  yearInput.addEventListener('change', () => {
    if (yearInput.value && yearInput.validity.valid) moveMonth(activeDate.getMonth(), Number(yearInput.value))
    else yearInput.value = activeDate.getFullYear()
  })
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    if (event.target === yearInput && event.key === 'Enter') {
      event.preventDefault()
      yearInput.dispatchEvent(new Event('change'))
      return
    }
    if (!grid.contains(event.target)) return
    const dayOfWeek = (activeDate.getDay() + 6) % 7
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -dayOfWeek, End: 6 - dayOfWeek }
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      moveMonth(activeDate.getMonth() + (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1), undefined, true)
    } else if (Object.hasOwn(steps, event.key)) {
      event.preventDefault()
      const target = date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() + steps[event.key])
      if (!inRange(target)) return
      activeDate = target
      render(true)
    }
  })
}
