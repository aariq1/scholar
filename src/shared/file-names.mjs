export function isPastPapers(entry) {
  return entry.directory && /^past[\s_-]*papers?$/i.test(entry.name.trim())
}
