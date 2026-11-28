const test = require('node:test')
const assert = require('node:assert/strict')
const { initialState, update, validate, portable, readPortable } = require('../src/core/model.cjs')
const { themes, resolveTheme, themeStyles } = require('../src/shared/themes.mjs')

test('palette previews follow the chosen mode', () => {
  assert.deepEqual(themes.map(theme => [theme.name, theme.description]), [
    ['Scholar Classic', 'Midnight and mint'], ['Purple', 'Aubergine and lavender'],
    ['Blue', 'Slate and cornflower'], ['Green', 'Forest and sage'],
    ['Rose', 'Mulberry and rose'], ['Monochrome', 'Charcoal and silver']
  ])
  assert.deepEqual(themes.map(theme => [theme.light.canvas, theme.dark.canvas]), [
    ['#F9FBFC', '#0D1725'], ['#FAF8FC', '#181321'], ['#F7FAFD', '#111929'],
    ['#F8FBF8', '#121E17'], ['#FDF8FA', '#21151C'], ['#FAFAFA', '#000000']
  ])
  assert.equal(resolveTheme({ theme: 'purple', mode: 'system' }, true).tokens['folder-green'], '#91C3B0')
  assert.equal(resolveTheme({ theme: 'purple', mode: 'system' }, false).tokens['folder-green'], '#4B7068')
  const monochrome = resolveTheme({ theme: 'monochrome', mode: 'dark' }).tokens
  const { 'todo-pending': pending, 'todo-clear': clear, ...palette } = monochrome
  assert.equal(pending, '#FF9D9E')
  assert.equal(clear, '#83CC99')
  for (const value of Object.values(palette).filter(value => value.startsWith('#'))) {
    assert.match(value, /^#([0-9A-F]{2})\1\1$/i)
  }
  const css = themeStyles()
  for (const { id } of themes) {
    for (const mode of ['light', 'dark']) {
      const resolved = resolveTheme({ theme: id, mode }, mode === 'light')
      assert.equal(resolved.id, id)
      assert.equal(resolved.scheme, mode)
      assert.ok(css.includes(`[data-theme="${id}"][data-scheme="${mode}"]`))
      assert.ok(css.includes(`[data-scheme="${mode}"] [data-theme-option="${id}"] .theme-preview`))
    }
  }
})

test('theme and appearance mode are validated and saved independently', () => {
  const state = initialState()
  assert.deepEqual(state.appearance, { theme: 'classic', mode: 'system' })
  for (const { id } of themes) {
    update(state, 'appearance', { theme: id })
    for (const mode of ['system', 'light', 'dark']) {
      update(state, 'appearance', { mode })
      assert.deepEqual(validate(state).appearance, { theme: id, mode })
      assert.deepEqual(readPortable(portable(state)).appearance, { theme: id, mode })
    }
  }
  assert.throws(() => update(state, 'appearance', { theme: 'ocean' }), /Invalid theme/)
  assert.throws(() => update(state, 'appearance', { mode: 'unknown' }), /Invalid appearance mode/)
})

test('previous settings and configurations migrate without blocking workspace startup', () => {
  for (const [legacy, theme, mode] of [
    ['system', 'classic', 'system'], ['light', 'classic', 'light'], ['dark', 'classic', 'dark'],
    ['arctic', 'classic', 'light'], ['sage', 'classic', 'light'], ['lavender', 'classic', 'light'],
    ['sunset', 'classic', 'light'], ['midnight', 'classic', 'dark'], ['obsidian', 'classic', 'dark'],
    ['ocean', 'classic', 'dark'], ['nord', 'classic', 'dark'],
    ['rose', 'rose', 'light'], ['monochrome', 'monochrome', 'light']
  ]) {
    const workspace = { ...initialState(), appearance: { theme: legacy } }
    assert.deepEqual(validate(workspace).appearance, { theme, mode })
    assert.deepEqual(readPortable(portable(workspace)).appearance, { theme, mode })
  }
})
