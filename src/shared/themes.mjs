// Original Scholar palette data from ScholarApp/DesignSystem/ThemePalette.swift.
export const themes = [
  { id: 'classic', name: 'Scholar Classic', description: 'Midnight and mint',
    light: {
      canvas: '#F9FBFC', sidebar: '#EDF2F5', surface: '#EFF4F6',
      ink: '#152332', muted: '#4F6474', line: '#D6E0E6',
      accent: '#006C61', secondary: '#006C61', selection: '#D3EBE6', action: '#006C61',
      folders: { grey: '#667583', blue: '#366FB3', yellow: '#A17617', green: '#3B8058', red: '#B74D5A', purple: '#7856A2' }
    },
    dark: {
      canvas: '#0D1725', sidebar: '#111D2B', surface: '#152232',
      ink: '#F0F4F8', muted: '#AABACB', line: '#2A3B4C',
      accent: '#6BE7D4', secondary: '#6BE7D4', selection: '#1B484C', action: '#2B6D66',
      folders: { grey: '#A6AFBE', blue: '#78A4E2', yellow: '#E3C171', green: '#80BC93', red: '#E38489', purple: '#BDA6DC' }
    }
  },
  { id: 'purple', name: 'Purple', description: 'Aubergine and lavender',
    light: {
      canvas: '#FAF8FC', sidebar: '#F0EBF6', surface: '#F3EFF8',
      ink: '#261B33', muted: '#665573', line: '#DFD5EA',
      accent: '#633893', secondary: '#57578D', selection: '#EBDDFA', action: '#633893',
      folders: { grey: '#756582', blue: '#535D99', yellow: '#886333', green: '#4B7068', red: '#984E73', purple: '#7849A2' }
    },
    dark: {
      canvas: '#181321', sidebar: '#231A2D', surface: '#2C2138',
      ink: '#F5EFFA', muted: '#C0B2D0', line: '#453653',
      accent: '#D3ADF6', secondary: '#B6B7ED', selection: '#49335F', action: '#7952A2',
      folders: { grey: '#B3A7C1', blue: '#A2A9E5', yellow: '#D1B279', green: '#91C3B0', red: '#DA9ABD', purple: '#CEA5F0' }
    }
  },
  { id: 'blue', name: 'Blue', description: 'Slate and cornflower',
    light: {
      canvas: '#F7FAFD', sidebar: '#EAF0F8', surface: '#ECF2FA',
      ink: '#16243B', muted: '#4A5E78', line: '#D3DFEE',
      accent: '#2357A1', secondary: '#326F85', selection: '#DBE7FA', action: '#2357A1',
      folders: { grey: '#627288', blue: '#3165B1', yellow: '#87662E', green: '#357575', red: '#8D5672', purple: '#685B9D' }
    },
    dark: {
      canvas: '#111929', sidebar: '#17243A', surface: '#1E2D46',
      ink: '#F0F5FF', muted: '#AEBED9', line: '#354862',
      accent: '#9DBEFF', secondary: '#91CADC', selection: '#293E62', action: '#3E62A1',
      folders: { grey: '#ADB9CE', blue: '#8EB4F7', yellow: '#D7B87D', green: '#80C4BD', red: '#D698AB', purple: '#B2A8EE' }
    }
  },
  { id: 'green', name: 'Green', description: 'Forest and sage',
    light: {
      canvas: '#F8FBF8', sidebar: '#EBF2EC', surface: '#EEF4EF',
      ink: '#192A20', muted: '#4E6658', line: '#D1E0D5',
      accent: '#246344', secondary: '#507251', selection: '#D9EBDE', action: '#246344',
      folders: { grey: '#64736C', blue: '#436A85', yellow: '#7E6B2F', green: '#3B7951', red: '#905B53', purple: '#725C8D' }
    },
    dark: {
      canvas: '#121E17', sidebar: '#192920', surface: '#213427',
      ink: '#EEF6EF', muted: '#ADBBAD', line: '#374E3F',
      accent: '#9DDBAE', secondary: '#B8CB8D', selection: '#294B36', action: '#3E7050',
      folders: { grey: '#AAB9B2', blue: '#94B9D0', yellow: '#D3BC80', green: '#8AC798', red: '#D99D8C', purple: '#BBA7D4' }
    }
  },
  { id: 'rose', name: 'Rose', description: 'Mulberry and rose',
    light: {
      canvas: '#FDF8FA', sidebar: '#F5EBEF', surface: '#F8EEF2',
      ink: '#331F29', muted: '#715768', line: '#E8D7DF',
      accent: '#983D63', secondary: '#875960', selection: '#F3DAE5', action: '#983D63',
      folders: { grey: '#796975', blue: '#5B6592', yellow: '#8A6535', green: '#507464', red: '#A04862', purple: '#825894' }
    },
    dark: {
      canvas: '#21151C', sidebar: '#2C1C26', surface: '#372431',
      ink: '#FAF0F5', muted: '#C7AEBB', line: '#503847',
      accent: '#F3A8C4', secondary: '#DBB0A7', selection: '#543041', action: '#964D6D',
      folders: { grey: '#BAAAB8', blue: '#A8B1DF', yellow: '#D7B483', green: '#A1C3AF', red: '#E797A8', purple: '#C6A4D9' }
    }
  },
  { id: 'monochrome', name: 'Monochrome', description: 'Charcoal and silver',
    light: {
      canvas: '#FAFAFA', sidebar: '#EFEFF0', surface: '#F3F3F3',
      ink: '#242527', muted: '#5B5D61', line: '#DBDDDF',
      accent: '#474B52', secondary: '#60636A', selection: '#DEDFE2', action: '#474B52',
      folders: { grey: '#66686B', blue: '#526271', yellow: '#766853', green: '#566B60', red: '#765A60', purple: '#6D5F76' }
    },
    dark: {
      canvas: '#000000', sidebar: '#090909', surface: '#141414',
      ink: '#F2F2F2', muted: '#ADADAD', line: '#2B2B2B',
      accent: '#DEDEDE', secondary: '#BCBCBC', selection: '#353535', action: '#505050',
      warning: '#FFFFFF', medium: '#C4C4C4',
      folders: { grey: '#9E9E9E', blue: '#C4C4C4', yellow: '#D8D8D8', green: '#ADADAD', red: '#B8B8B8', purple: '#969696' }
    }
  },
]

export const themeIds = themes.map(theme => theme.id)
export const appearanceModes = ['system', 'light', 'dark']
export const folderAccents = Object.keys(themes[0].light.folders)
// The preview uses the first four VCE subjects from ScholarCore/Subject.swift.
export const previewAccents = ['yellow', 'blue', 'green', 'red']

const byId = new Map(themes.map(theme => [theme.id, theme]))

function tokens(palette, scheme) {
  const dark = scheme === 'dark'
  const { canvas, sidebar, surface, ink, muted, line, accent, secondary, selection, action, folders } = palette
  const todoPending = dark ? '#FF9D9E' : '#AD2E40'
  const { warning = todoPending, medium = dark ? '#E8C572' : '#895D06' } = palette
  return {
    canvas, sidebar, surface, raised: surface, text: ink, muted, soft: muted, line, accent, secondary, selection, control: action,
    'control-ink': dark ? ink : '#FFFFFF',
    hover: 'color-mix(in srgb, var(--text) 5.5%, transparent)',
    'focus-ring': accent, 'scroll-thumb': muted,
    danger: warning, high: warning, medium, low: muted,
    'todo-pending': todoPending, 'todo-clear': dark ? '#83CC99' : '#277943',
    'warning-surface': 'color-mix(in srgb, var(--danger) 10%, var(--surface))',
    'modal-scrim': 'color-mix(in srgb, #000000 44%, transparent)',
    shadow: '0 16px 60px color-mix(in srgb, #000000 ' + (dark ? '56%' : '19%') + ', transparent)',
    ...Object.fromEntries(Object.entries(folders).map(([key, value]) => ['folder-' + key, value]))
  }
}

export function resolveTheme({ theme, mode }, systemDark) {
  const scheme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode
  return { id: theme, scheme, tokens: tokens(byId.get(theme)[scheme], scheme) }
}

export function themeStyles() {
  const rules = []
  const declarations = values => Object.entries(values).map(([key, value]) => '--' + key + ':' + value + ';').join('')
  for (const { id } of themes) {
    for (const mode of ['light', 'dark']) {
      const { scheme, tokens: values } = resolveTheme({ theme: id, mode })
      rules.push(`:root[data-theme="${id}"][data-scheme="${scheme}"]{color-scheme:${scheme};${declarations(values)}}`)
      rules.push(`:root[data-scheme="${scheme}"] [data-theme-option="${id}"] .theme-preview{${declarations(values)}}`)
    }
  }
  for (const accent of folderAccents) {
    rules.push(`[data-folder-accent="${accent}"]{--item-color:var(--folder-${accent});}`)
  }
  return rules.join('\n')
}
