import type { Language } from '../language'
import { navGroups, routes } from '../ui'

/** The nav item that a page without its own item belongs to. */
const PARENT: Record<string, string> = { tag: 'woche', rezept: 'rezepte', vorschlaege: 'rezepte' }

/** The titles of the pages that the bar does not name. */
const TITLES: Record<Language, { diary: string; setup: string }> = {
  de: { diary: 'Verträglichkeitstagebuch', setup: 'Einrichtung' },
  en: { diary: 'Food tolerance diary', setup: 'Setup' },
}

/** What the own application shows at a path. An unknown path shows the diary. */
export function standaloneRoute(pathname: string, language: Language) {
  const path = pathname.replace(/^\/+|\/+$/g, '')
  const route = routes.find((candidate) => candidate.path === path) ?? routes[0]
  const group = navGroups[language]
  const item = group.items.find((candidate) => candidate.href === (PARENT[route.path] ?? route.path))
  const texts = TITLES[language]
  const title = route.path === '' ? texts.diary : `${item?.label ?? texts.setup} · ${group.title}`
  return { Page: route.Page, currentId: item?.id, title }
}
