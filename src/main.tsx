import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell, Sidebar } from '@rbe/orgme-ui'
import '@rbe/orgme-ui/styles.css'
import { DiaryPage, navGroup } from './ui'

// The own application of the diary: the bar of the design package with only
// the diary group (ADR-0026 decision 6 of rbe/finanzdesk), and the diary on
// its own origin.
const standaloneGroup = {
  ...navGroup,
  items: navGroup.items.map((item) => ({ ...item, href: `/${item.href}` })),
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
document.title = 'Verträglichkeitstagebuch'
createRoot(root).render(
  <StrictMode>
    <Shell
      title={navGroup.title}
      labels={{ openMenu: 'Menü öffnen', closeMenu: 'Menü schließen', navigation: 'Navigation' }}
      sidebar={() => <Sidebar brand="Ernährung" groups={[standaloneGroup]} currentId="ernaehrung-tagebuch" />}
    >
      <DiaryPage apiBase="" />
    </Shell>
  </StrictMode>,
)
