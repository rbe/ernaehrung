import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell, Sidebar } from '@rbe/orgme-ui'
import '@rbe/orgme-ui/styles.css'
import { standaloneRoute } from './planer/standalone'
import { navGroup } from './ui'

// The own application: the bar of the design package with only the group of this subsystem (ADR-0026
// decision 6 of rbe/finanzdesk), and each page of the package at /<path> on its own origin.
const standaloneGroup = {
  ...navGroup,
  items: navGroup.items.map((item) => ({ ...item, href: `/${item.href}` })),
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
const { Page, currentId, title } = standaloneRoute(window.location.pathname)
document.title = title
createRoot(root).render(
  <StrictMode>
    <Shell
      title={navGroup.title}
      labels={{ openMenu: 'Menü öffnen', closeMenu: 'Menü schließen', navigation: 'Navigation' }}
      sidebar={() => <Sidebar brand="Ernährung" groups={[standaloneGroup]} currentId={currentId} />}
    >
      <Page apiBase="" />
    </Shell>
  </StrictMode>,
)
