import { useEffect } from 'react'
import { Shell, Sidebar } from '@rbe/orgme-ui'
import { TEXTS } from './App.texts'
import { useOwnLanguage, type Language } from './language'
import { LanguageSwitch } from './LanguageSwitch'
import { SignedOutNotice, SignOutLink } from './Login'
import { standaloneRoute } from './planer/standalone'
import { navGroups } from './ui'

/** The group of the sidebar with each page at /<path> on the own origin. */
function ownGroup(language: Language) {
  const group = navGroups[language]
  return { ...group, items: group.items.map((item) => ({ ...item, href: `/${item.href}` })) }
}

/**
 * The own application: the bar of the design package with only the group of this subsystem (ADR-0026
 * decision 6 of rbe/orgme), in the language that the owner chose here.
 */
export function App() {
  const [language, choose] = useOwnLanguage()
  const { Page, currentId, title } = standaloneRoute(window.location.pathname, language)
  const group = ownGroup(language)

  useEffect(() => {
    document.title = title
    document.documentElement.lang = language
  }, [title, language])

  return (
    <Shell
      title={group.title}
      labels={TEXTS[language]}
      sidebar={() => (
        <Sidebar
          brand={group.title}
          groups={[group]}
          currentId={currentId}
          footer={
            <>
              <SignOutLink language={language} />
              <LanguageSwitch language={language} choose={choose} />
            </>
          }
        />
      )}
    >
      <SignedOutNotice language={language} />
      <Page apiBase="" language={language} />
    </Shell>
  )
}
