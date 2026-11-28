export function localDate(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function greeting(name, now = new Date()) {
  const hour = now.getHours()
  const salutation = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${salutation}, ${name}` : salutation
}

export function homeworkBuckets(homework, now = new Date()) {
  const today = localDate(now)
  const end = new Date(now)
  end.setDate(now.getDate() + 7)
  const cutoff = localDate(end)
  const pending = homework.filter(item => !item.completedAt)
  const scheduled = pending.filter(item => item.due).sort((a, b) => a.due.localeCompare(b.due))
  return {
    overdue: scheduled.filter(item => item.due < today),
    today: scheduled.filter(item => item.due === today),
    upcoming: scheduled.filter(item => item.due > today && item.due <= cutoff),
    nextSevenDays: scheduled.filter(item => item.due >= today && item.due < cutoff),
    pending, completed: homework.filter(item => item.completedAt)
  }
}

