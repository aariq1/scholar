import { button, checked, defaultFolderColour, escape, icon } from '/ui/ui.mjs'

const standardColours = [
  ['FDE8E7', 'FFE9D6', 'FFF4C7', 'ECF6CB', 'DCF5DE', 'D7F7EF', 'D5F5FA', 'DEEFFF', 'E4E7FF', 'EEE3FA', 'F9E1F4', 'FCE4EB'],
  ['F4A4A4', 'FFBE8F', 'F6D56B', 'D4E98A', 'A9DCA9', '9CE2D0', '96E5EF', 'A5D1FF', 'AFBAF5', 'CDB2F0', 'E8A8E0', 'F3A9BE'],
  ['D68383', 'D7A486', 'C7AF69', 'AAB66D', '86AC87', '7FB4A8', '7BB2BC', '7D9DBB', '8B8FB8', 'A795BD', 'BC8BAF', 'C58B9F'],
  ['E64D4D', 'EF792D', 'E7B521', 'A6B926', '58A65C', '1DA88D', '26B6CC', '428EE5', '5A63D2', '9756CC', 'CD4FAB', 'D54C7C'],
  ['FF2424', 'FF5900', 'FFD400', 'C4F000', '39DF45', '00E5A8', '00DFF5', '008FFF', '334DFF', '9F39FF', 'EF25DA', 'FF247D'],
  ['A92535', 'AC471A', '98730E', '6F811C', '2D7538', '117364', '127A87', '235DA7', '374294', '663689', '8E317A', '9A2B53'],
  ['621521', '692B16', '55420E', '3E4815', '1D4826', '103E37', '12434D', '19345F', '262757', '3F2158', '52204A', '611B35'],
  ['FFFFFF', 'F8F5EF', 'E6E7EA', 'C4C8CF', '9CA3AD', '717984', '45505C', '20252B', '000000', 'D5BA9F', '9B7356', '503629']
].flat().map(value => '#' + value)

export function folderColourPicker(folder, tab) {
  const index = folder ? tab.folders.indexOf(folder) : tab.folders.length
  const fallback = defaultFolderColour(folder, index)
  const value = folder?.color?.toUpperCase() || ''
  return `<details class="folder-colour-picker" data-fallback="${fallback}">
    <summary><span>Accent colour</span><span class="colour-preview">
      <span class="colour-swatch" data-colour-preview data-color="${escape(value || fallback)}"></span>
      <span data-colour-label>${value ? escape(value) : 'Default'}</span>${icon('down')}
    </span></summary>
    <input type="hidden" name="color" value="${escape(value)}">
    <fieldset class="folder-colour-options"><legend>Standard colours</legend>
      <div class="folder-colour-grid">${standardColours.map(colour => `
        <label class="colour-swatch" data-color="${colour}" data-tooltip="${colour}">
          <input type="radio" name="folder-colour-swatch" aria-label="${colour}" value="${colour}" ${checked(colour === value)}>
        </label>`).join('')}</div>
      <div class="folder-colour-tools">
        ${button('Use default colour', 'folder-colour-default', { className: 'secondary', pressed: !value })}
        <label>Custom colour<input class="folder-custom-colour" type="color" value="${escape(value || fallback)}"></label>
      </div>
      ${folder ? '<small>Colour changes save immediately.</small>' : ''}
    </fieldset>
  </details>`
}

export function reflectFolderColour(picker, colour) {
  const value = colour.toUpperCase()
  const display = value || picker.dataset.fallback
  picker.querySelector('[name="color"]').value = value
  picker.querySelector('[data-colour-preview]').style.setProperty('--item-color', display)
  picker.querySelector('[data-colour-label]').textContent = value || 'Default'
  picker.querySelector('.folder-custom-colour').value = display
  picker.querySelector('[data-action="folder-colour-default"]').setAttribute('aria-pressed', String(!value))
  for (const swatch of picker.querySelectorAll('[name="folder-colour-swatch"]')) {
    swatch.checked = swatch.value === value
  }
}
