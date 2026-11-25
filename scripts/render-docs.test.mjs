// id: ADR-0008
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { renderDocs, renderMarkdown } from './render-docs.mjs'

describe('renderMarkdown', () => {
  it('renders headings, lists, code, and links', () => {
    const { title, body } = renderMarkdown(
      '# Titel\n\nEin Satz mit `code` und [Link](https://example.test).\n\n- eins\n- zwei\n\n```sh\npodman pull app\n```\n',
    )
    expect(title).toBe('Titel')
    expect(body).toContain('<h1>Titel</h1>')
    expect(body).toContain('<code>code</code>')
    expect(body).toContain('<a href="https://example.test">Link</a>')
    expect(body).toContain('<li>eins</li>')
    expect(body).toContain('<pre><code>podman pull app</code></pre>')
  })

  it('escapes raw HTML', () => {
    const { body } = renderMarkdown('## Abschnitt\n\n<script>alert(1)</script>\n')
    expect(body).toContain('&lt;script&gt;')
    expect(body).not.toContain('<script>')
  })
})

describe('renderDocs', () => {
  const roots = []
  afterEach(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true })
    roots.length = 0
  })

  it('writes HTML under build/docs and leaves the app tree alone', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'ernaehrung-docs-'))
    roots.push(root)
    const docs = path.join(root, 'docs')
    mkdirSync(docs)
    writeFileSync(path.join(docs, 'anleitung.md'), '# Anleitung\n\nText.\n')
    const pages = renderDocs(root)
    expect(pages).toEqual(['anleitung.html'])
    const html = readFileSync(path.join(root, 'build', 'docs', 'anleitung.html'), 'utf8')
    expect(html).toContain('<h1>Anleitung</h1>')
    const index = readFileSync(path.join(root, 'build', 'docs', 'index.html'), 'utf8')
    expect(index).toContain('anleitung.html')
    expect(html).not.toContain('AGENTS.md')
  })
})
