import { QuickPickItem, window } from 'vscode'
import { CurrentFile } from '~/core'
import i18n from '~/i18n'
import { GoToKey } from './manipulations/gotoKey'

interface KeySearchItem extends QuickPickItem {
  keypath: string
}

export async function SearchKeys() {
  const picker = window.createQuickPick<KeySearchItem>()
  const loader = CurrentFile.loader

  picker.placeholder = i18n.t('prompt.search_keys')
  picker.matchOnDescription = true
  picker.matchOnDetail = true
  picker.items = Object.values(loader.flattenLocaleTree)
    .map((node) => {
      const translations = Object.values(node.locales)
        .map(record => `${record.locale}: ${record.value.replace(/\s+/g, ' ').trim()}`)
        .sort((a, b) => a.localeCompare(b))

      return {
        label: node.keypath,
        description: translations.join(' · '),
        keypath: node.keypath,
      }
    })
    .sort((a, b) => a.keypath.localeCompare(b.keypath))

  picker.onDidAccept(() => {
    const selection = picker.activeItems[0]
    picker.hide()
    if (selection)
      void GoToKey({ keypath: selection.keypath })
  })

  picker.onDidHide(() => picker.dispose())
  picker.show()
}
