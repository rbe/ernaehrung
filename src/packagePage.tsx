import type { SubsystemPageProps } from '@rbe/orgme-contract'
import { type ComponentType, useState } from 'react'
import { initialLanguage, LanguageProvider } from './language'

/**
 * A page of the UI package in the language of the shell (rule 9 of the contract). Without the prop `language`,
 * the page has the language of the own application.
 */
export function packagePage<Props extends SubsystemPageProps>(Page: ComponentType<Props>): ComponentType<Props> {
  function PackagePage(props: Props) {
    const [own] = useState(initialLanguage)
    const language = props.language ?? own
    return (
      <LanguageProvider value={language}>
        <div lang={language}>
          <Page {...props} />
        </div>
      </LanguageProvider>
    )
  }
  return PackagePage
}
