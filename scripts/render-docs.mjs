import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
}

export function renderMarkdown(markdown) {
  const lines = markdown.replaceAll('\r\n', '\n').split('\n')
  const blocks = []
  let title = 'Dokumentation'
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (line.startsWith('```')) {
      const code = []
      index += 1
      while (index < lines.length && !lines[index].startsWith('```')) {
        code.push(escapeHtml(lines[index]))
        index += 1
      }
      if (index < lines.length) index += 1
      blocks.push(`<pre><code>${code.join('\n')}</code></pre>`)
      continue
    }
    const heading = /^(#{1,3}) (.+)$/.exec(line)
    if (heading) {
      const level = heading[1].length
      if (level === 1) title = heading[2].trim()
      blocks.push(`<h${level}>${inline(heading[2].trim())}</h${level}>`)
      index += 1
      continue
    }
    if (line.startsWith('- ')) {
      const items = []
      while (index < lines.length && lines[index].startsWith('- ')) {
        items.push(`<li>${inline(lines[index].slice(2).trim())}</li>`)
        index += 1
      }
      blocks.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    if (line.trim() === '') {
      index += 1
      continue
    }
    const paragraph = []
    while (
      index < lines.length &&
      lines[index].trim() !== '' &&
      !lines[index].startsWith('#') &&
      !lines[index].startsWith('- ') &&
      !lines[index].startsWith('```')
    ) {
      paragraph.push(lines[index].trim())
      index += 1
    }
    blocks.push(`<p>${inline(paragraph.join(' '))}</p>`)
  }
  return { title, body: blocks.join('\n') }
}

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="de">
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<body>
<main>
${body}
</main>
</body>
</html>
`
}

function markdownFiles(dir, prefix = '') {
  const found = []
  for (const name of readdirSync(dir).sort()) {
    const relative = prefix ? `${prefix}/${name}` : name
    const absolute = path.join(dir, name)
    if (statSync(absolute).isDirectory()) {
      found.push(...markdownFiles(absolute, relative))
    } else if (name.endsWith('.md')) {
      found.push(relative)
    }
  }
  return found
}

export function renderDocs(root) {
  const docsDir = path.join(root, 'docs')
  const outDir = path.join(root, 'build', 'docs')
  let files
  try {
    files = markdownFiles(docsDir)
  } catch {
    throw new Error('docs/ is missing. The docs job renders that directory.')
  }
  if (files.length === 0) throw new Error('docs/ has no Markdown to render.')
  mkdirSync(outDir, { recursive: true })
  const pages = []
  for (const relative of files) {
    const rendered = renderMarkdown(readFileSync(path.join(docsDir, relative), 'utf8'))
    const htmlName = `${relative.replace(/\.md$/, '')}.html`
    mkdirSync(path.dirname(path.join(outDir, htmlName)), { recursive: true })
    writeFileSync(path.join(outDir, htmlName), page(rendered.title, rendered.body))
    pages.push({ href: htmlName, title: rendered.title })
  }
  const index = page(
    'Dokumentation',
    `<h1>Dokumentation</h1>\n<ul>${pages.map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a></li>`).join('')}</ul>`,
  )
  writeFileSync(path.join(outDir, 'index.html'), index)
  return pages.map((item) => item.href)
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    const pages = renderDocs(process.cwd())
    console.log(`Rendered ${pages.length} docs page(s) to build/docs`)
  } catch (error) {
    console.error(error.message || error)
    process.exit(1)
  }
}
