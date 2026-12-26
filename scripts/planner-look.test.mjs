import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// id: ADR-0010
// Rule 6: a shell such as OrgMe does not load the styles of @rbe/orgme-ui, so the planner brings its own copy of
// the rules that it uses. These tests find a copy that is old or not complete.

const PACKAGE = 'node_modules/@rbe/orgme-ui/src'
const SCOPE = ':where(.ernaehrung-planer) '

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8')

/** The declarations of each selector. A selector in a media query has the query in front of it. */
function declarations(css) {
  const found = new Map()
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const media = /@media[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g
  for (const block of text.matchAll(media)) collect(block[1] ?? '', block[0].split('{')[0]?.trim() ?? '', found)
  collect(text.replace(media, ''), '', found)
  return found
}

function collect(css, media, found) {
  for (const [, selectors = '', body = ''] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.split(/,(?![^(]*\))/)) {
      const key = `${media} ${selector}`.replace(/\s+/g, ' ').replaceAll("'", '"').trim()
      found.set(key, `${found.get(key) ?? ''}${body.replace(/\s+/g, ' ').trim()}`)
    }
  }
}

const copy = [...declarations(read('src/planer/design.css'))].filter(([selector]) => selector.includes(SCOPE))
const original = declarations(['base', 'components'].map((name) => read(`${PACKAGE}/styles/${name}.css`)).join('\n'))

describe('the look of the planner in a shell', () => {
  it('has the same rules as the design package', () => {
    expect(copy.length).toBeGreaterThan(40)
    for (const [selector, body] of copy)
      expect([selector, body]).toEqual([selector, original.get(selector.replace(SCOPE, ''))])
  })

  it('has a rule for each class of the design package that the pages use', () => {
    const pages = fs.readdirSync('src/planer').filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
    const sources = pages.map((file) => read(`src/planer/${file}`)).join('\n')
    const classes = new Set(sources.match(/(?<=[\s"'`])ui-[a-z]+(?:-[a-z]+)*/g))
    for (const component of ['card', 'section-title', 'badge', 'btn', 'empty', 'error', 'modal', 'modal-overlay'])
      classes.add(`ui-${component}`)
    const selectors = copy.map(([selector]) => selector)
    for (const name of classes) expect(selectors).toContain(`${SCOPE}.${name}`)
  })
})
