import { navGroup, routes } from '../ui'

/** The nav item that a page without its own item belongs to. */
const PARENT: Record<string, string> = { tag: 'woche', rezept: 'rezepte', vorschlaege: 'rezepte' }

/** What the own application shows at a path. An unknown path shows the diary. */
export function standaloneRoute(pathname: string) {
  const path = pathname.replace(/^\/+|\/+$/g, '')
  const route = routes.find((candidate) => candidate.path === path) ?? routes[0]
  const item = navGroup.items.find((candidate) => candidate.href === (PARENT[route.path] ?? route.path))
  const title = route.path === '' ? 'Verträglichkeitstagebuch' : `${item?.label ?? 'Einrichtung'} · ${navGroup.title}`
  return { Page: route.Page, currentId: item?.id, title }
}
