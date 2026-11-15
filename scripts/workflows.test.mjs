import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const workflowDir = new URL('../.github/workflows/', import.meta.url)
const SDLC_SHA256 = '45c6cf23664d030c61f0fedd2d0639cd9dc2dc7bb03c14167dce61fed9d495d6'

const jobNames = ['setup', 'build', 'test', 'docs', 'publish-container', 'report']

const makeSteps = [
  'cleanup-actions-artifacts',
  'setup',
  'build',
  'test',
  'docs',
  'login',
  'publish-container',
  'cleanup-container-versions',
  'report',
]

function read(name) {
  return readFileSync(new URL(name, workflowDir), 'utf8')
}

function files() {
  return readdirSync(workflowDir)
    .filter((name) => name.endsWith('.yml'))
    .sort()
}

function block(source, key) {
  const lines = source.split('\n')
  const start = lines.findIndex((line) => line === `${key}:`)
  if (start === -1) throw new Error(`missing ${key}`)
  const body = []
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break
    body.push(line)
  }
  return body.join('\n')
}

function triggers(source) {
  const on = block(source, 'on')
  return {
    workflow_call: /\bworkflow_call:/.test(on),
    workflow_dispatch: /\bworkflow_dispatch:/.test(on),
    pull_request: /\bpull_request:/.test(on),
    everyBranch: /branches:\s*\['\*\*'\]/.test(on),
    tags: /^\s*tags:/m.test(on),
  }
}

function jobs(source) {
  const lines = block(source, 'jobs').split('\n')
  const chunks = []
  let current = null
  for (const line of lines) {
    if (/^ {2}[A-Za-z0-9_-]+:\s*$/.test(line)) {
      if (current) chunks.push(current)
      current = [line]
    } else if (current) current.push(line)
  }
  if (current) chunks.push(current)
  return Object.fromEntries(chunks.map((chunk) => [chunk[0].trim().replace(/:$/, ''), chunk.join('\n')]))
}

function uploadBlocks(source) {
  return source.split('uses: actions/upload-artifact@v7').slice(1).map((part) => {
    const lines = []
    for (const line of part.split('\n').slice(1)) {
      if (/^ {6}- /.test(line)) break
      lines.push(line)
    }
    return lines.join('\n')
  })
}

function makefile() {
  return readFileSync(new URL('../Makefile', import.meta.url), 'utf8')
}

function targetChunk(source, name) {
  const lines = source.split('\n')
  const start = lines.findIndex((line) => line.startsWith(`${name}:`))
  if (start === -1) throw new Error(`missing target ${name}`)
  const body = [lines[start]]
  for (const line of lines.slice(start + 1)) {
    if (/^[a-zA-Z0-9_-]+:/.test(line)) break
    body.push(line)
  }
  return body.join('\n')
}

describe('workflow', () => {
  const source = read('ci.yml')
  const pipeline = jobs(source)

  it('keeps the app workflow beside the client publish workflow', () => {
    expect(files()).toEqual(['ci.yml', 'publish-client.yml'])
    const on = triggers(source)
    expect(on.workflow_call).toBe(false)
    expect(on.pull_request).toBe(false)
    expect(on.workflow_dispatch).toBe(true)
    expect(on.everyBranch).toBe(true)
    expect(on.tags).toBe(false)
    expect(source).not.toContain('v*.*.*')
    expect(source).not.toContain("startsWith(github.ref, 'refs/tags/v')")
    expect(source).toContain('type: choice')
    expect(source).toContain('options: [setup, build, test, docs, publish-container, report]')
    expect(source).toContain(
      "cancel-in-progress: ${{ github.event_name == 'push' && github.ref != format('refs/heads/{0}', github.event.repository.default_branch) }}",
    )
    expect(source).not.toContain('github.ref_type')
  })

  it('runs the jobs in order and each run step is make', () => {
    expect(Object.keys(pipeline)).toEqual(jobNames)
    const runs = [...source.matchAll(/^\s*(?:- )?run: (.*)$/gm)].map((match) => match[1])
    expect(runs).toEqual(makeSteps.map((name) => `make ${name}`))
    for (const run of runs) {
      expect(run, run).toMatch(/^make [a-z0-9-]+$/)
    }
    expect(source).not.toMatch(/run: \|/)
    expect(runs.join('\n')).not.toMatch(/\btar\b|\btee\b|\bnpm\b|\bpodman\b|\bprintf\b/)
    expect(source).not.toMatch(/\bpodman\b/)
    expect(source).not.toMatch(/\bnpm\b/)
    for (const name of jobNames) {
      expect(pipeline[name], name).toMatch(new RegExp(`^\\s*(?:- )?run: make ${name}\\s*$`, 'm'))
    }
    expect(source).not.toMatch(/make host-checks|make ci\b|make npm-tarball|make npm-publish|make macos-binary|make ci-image|make release-assets|make prune-container-versions/)
    expect(source).not.toContain('npm-package')
    expect(source).not.toContain('publish-npm')
    expect(source).not.toContain('publish-github')
    expect(source).not.toContain('prune-container-versions')
    expect(source).not.toContain('host-checks')
    expect(source).not.toContain('context.env')
    expect(source).not.toContain('SAVE_IMAGE')
    expect(source).not.toMatch(/\bgh release\b/)
    expect(source).not.toContain('contents: write')
    expect(source).not.toContain('id-token:')
    expect(source).not.toContain('actions/setup-node')
    expect(source).not.toMatch(/\bnpm ci\b|\bnpm test\b|\bnpm pack\b|\bnpm publish\b/)
    expect(source).not.toMatch(/docker/i)
    expect(source).not.toMatch(/workflow_call/)
  })

  it('keeps the image name and the Node version in one place', () => {
    const env = block(source, 'env')
    expect(env).toContain('IMAGE: ghcr.io/rbe/ernaehrung')
    expect(env).toContain('IMAGE_NAME: ghcr.io/rbe/ernaehrung')
    expect(env).toContain('NODE_VERSION: "24"')
    expect(env).toContain('SDLC_DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}')
    expect(source.match(/IMAGE_NAME:/g)).toEqual(['IMAGE_NAME:'])
    expect(source.match(/NODE_VERSION:/g)).toEqual(['NODE_VERSION:'])
  })

  it('uses the latest major versions of the GitHub actions it calls', () => {
    const uses = [...source.matchAll(/uses: (actions\/[^\s]+)/g)].map((match) => match[1])
    expect(uses.length).toBeGreaterThan(0)
    for (const use of uses) {
      expect(use, use).toMatch(/^actions\/(checkout@v7|upload-artifact@v7|download-artifact@v8)$/)
    }
    expect(source).not.toMatch(/actions\/checkout@v[1-6]\b/)
    expect(source).not.toMatch(/actions\/setup-node@v[1-6]\b/)
    expect(source).not.toMatch(/actions\/upload-artifact@v[1-6]\b/)
    expect(source).not.toMatch(/actions\/download-artifact@v[1-7]\b/)
  })

  it('passes artifacts forward and does not repeat an earlier job inside a later one', () => {
    expect(pipeline.setup).toContain('name: deps')
    expect(pipeline.setup).toContain('path: build/deps/node_modules.tar')
    expect(pipeline.setup).toContain('actions/upload-artifact@v7')
    expect(pipeline.build).toContain('name: deps')
    expect(pipeline.build).toContain('path: build/deps')
    expect(pipeline.build).toContain('actions/download-artifact@v8')
    expect(pipeline.build).toContain('name: image')
    expect(pipeline.build).toContain('path: build/image')
    expect(pipeline.build).toContain('needs: setup')
    expect(pipeline.test).toContain('needs: setup')
    expect(pipeline.test).toContain('name: deps')
    expect(pipeline.test).toContain('build/test-results')
    expect(pipeline.test).toContain('build/coverage')
    expect(pipeline.test).toContain('name: report-test')
    expect(pipeline.docs).toContain('needs: setup')
    expect(pipeline.docs).not.toContain('needs: [')
    expect(pipeline.docs).not.toContain('name: deps')
    expect(pipeline.docs).toContain('name: docs')
    expect(pipeline.docs).toContain('path: build/docs')
    expect(pipeline['publish-container']).toContain('needs: [build, test]')
    expect(pipeline['publish-container']).not.toContain('name: docs')
    expect(pipeline['publish-container']).not.toContain('name: deps')
    expect(pipeline['publish-container']).toContain('name: image')
    expect(pipeline['publish-container']).toContain('path: build/image')
    expect(pipeline['publish-container']).not.toContain('make build')
    expect(pipeline.report).toContain('needs: [setup, build, test, docs, publish-container]')
    expect(pipeline.report).toContain('pattern: report-*')
    expect(pipeline.report).toContain('path: build/inputs')
    expect(pipeline.report).toContain('name: report')
    expect(pipeline.report).toContain('path: build/report')
    expect(pipeline.report).not.toContain('npm test')
    expect(pipeline.report).not.toContain('make build')
    expect(source).not.toContain('macos-package')
    expect(pipeline['publish-container']).not.toContain('needs.publish-container')
    expect(pipeline['publish-container']).not.toContain('needs.report')
    for (const name of jobNames) {
      if (name === 'report') continue
      expect(pipeline[name], name).toContain(`name: report-${name}`)
      expect(pipeline[name], name).toContain('if: always()')
    }
  })

  it('sets retention on every upload: 1 day for intermediates, 14 for report and docs', () => {
    const uploads = uploadBlocks(source)
    expect(uploads.length).toBe(source.match(/uses: actions\/upload-artifact@v7/g).length)
    expect(uploads.length).toBeGreaterThanOrEqual(9)
    for (const upload of uploads) {
      const name = upload.match(/name: (\S+)/)[1]
      const days = upload.match(/retention-days: (\d+)/)
      expect(days, name).not.toBeNull()
      if (name === 'report' || name === 'docs') expect(days[1], name).toBe('14')
      else expect(days[1], name).toBe('1')
    }
  })

  it('publishes the default branch and a manual job, and not a tag or any other branch', () => {
    for (const name of ['build', 'test']) {
      expect(pipeline[name], name).toContain("github.event_name == 'push'")
      expect(pipeline[name], name).toContain(`"${name}"`)
      expect(pipeline[name], name).toContain('"publish-container"')
      expect(pipeline[name], name).not.toContain('refs/tags/v')
      expect(pipeline[name], name).not.toContain("github.ref == 'refs/heads/master'")
    }
    expect(pipeline.docs).toContain("github.event_name == 'push'")
    expect(pipeline.docs).toContain('"docs"')
    expect(pipeline.docs).not.toContain('"publish-container"')
    expect(pipeline.docs).not.toContain('refs/tags/v')
    const publish = pipeline['publish-container']
    expect(publish).toContain("inputs.job == 'publish-container'")
    expect(publish).toContain("github.event_name == 'push'")
    expect(publish).toContain("github.ref == format('refs/heads/{0}', github.event.repository.default_branch)")
    expect(publish).not.toContain('refs/tags/v')
    expect(publish).not.toContain("github.ref == 'refs/heads/master'")
    expect(publish).not.toContain("github.ref == 'refs/heads/main'")
    expect(publish).toContain('needs: [build, test]')
    expect(publish).not.toContain('needs.report.result')
    expect(pipeline.setup).not.toContain('refs/tags/v')
  })

  it('runs report last and still runs when publish is skipped or fails', () => {
    expect(Object.keys(pipeline).at(-1)).toBe('report')
    const reportIf = pipeline.report.split('runs-on:')[0]
    expect(reportIf).toContain('!cancelled()')
    expect(reportIf).not.toContain("needs.publish-container.result == 'success'")
    expect(reportIf).not.toContain("needs.publish-container.result == 'failure'")
    expect(reportIf).not.toContain("needs.publish-container.result == 'skipped'")
    expect(pipeline.report).toContain('continue-on-error: true')
    expect(pipeline.report).toContain('JOB_RESULT_PUBLISH_CONTAINER')
    expect(pipeline.report).toContain('if: always()')
  })

  it('frees artifact storage before setup uploads, and cleans package versions only after a push', () => {
    const setupRuns = [...pipeline.setup.matchAll(/^\s*(?:- )?run: make (\S+)\s*$/gm)].map((match) => match[1])
    expect(setupRuns[0]).toBe('cleanup-actions-artifacts')
    expect(setupRuns.indexOf('cleanup-actions-artifacts')).toBeLessThan(setupRuns.indexOf('setup'))
    expect(pipeline.setup.indexOf('run: make cleanup-actions-artifacts')).toBeLessThan(pipeline.setup.indexOf('actions/upload-artifact'))
    expect(pipeline.setup).toContain('actions: write')
    expect(pipeline.setup).toContain('GH_TOKEN: ${{ github.token }}')
    const publish = pipeline['publish-container']
    const pushAt = publish.indexOf('run: make publish-container')
    const cleanupAt = publish.indexOf('run: make cleanup-container-versions')
    expect(pushAt).toBeGreaterThan(-1)
    expect(cleanupAt).toBeGreaterThan(pushAt)
    expect(publish).toContain('GH_TOKEN: ${{ github.token }}')
    expect(publish).toContain('github.run_number')
    expect(publish).toContain('fetch-depth: 0')
    expect(publish).toContain('fetch-tags: true')
    const cleanupStep = publish.slice(publish.indexOf('- run: make cleanup-container-versions')).split('\n      - ')[0]
    expect(cleanupStep).not.toContain('if:')
    for (const name of jobNames) {
      if (name === 'publish-container') continue
      expect(pipeline[name], name).not.toContain('cleanup-container-versions')
      expect(pipeline[name], name).not.toContain('fetch-depth:')
    }
    expect(pipeline.setup).not.toContain('fetch-depth:')
  })

  it('names the pipeline in the docs and keeps the removed targets out', () => {
    for (const file of ['../AGENTS.md', '../README.md', '../docs/pipeline-rules.md', '../docs/pipeline.md']) {
      const text = readFileSync(new URL(file, import.meta.url), 'utf8')
      expect(text, file).not.toContain('npm-package')
      expect(text, file).not.toContain('publish-npm')
      expect(text, file).not.toContain('host-checks')
      expect(text, file).not.toContain('prune-container-versions')
      if (!file.endsWith('pipeline-rules.md')) expect(text, file).not.toContain('publish-github')
      for (const name of jobNames) expect(text, `${file} ${name}`).toContain(name)
      expect(text, file).toContain('cleanup-container-versions')
    }
    const agents = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8')
    expect(agents).not.toContain('publish-github')
    expect(agents).toContain('A tag push does not start a run.')
    expect(agents).toContain('cleanup-actions-artifacts')
    const rules = readFileSync(new URL('../docs/pipeline-rules.md', import.meta.url), 'utf8')
    expect(rules).toContain('publish-github')
    expect(rules).toContain('does not publish a GitHub release')
    expect(rules).toContain('retention-days')
    expect(rules).toContain('sdlc.mk')
  })

  it('keeps publish permissions on the publish job', () => {
    expect(pipeline.setup).not.toContain('packages: write')
    expect(pipeline.build).not.toContain('packages: write')
    expect(pipeline.test).not.toContain('packages: write')
    expect(pipeline.docs).not.toContain('packages: write')
    expect(pipeline.report).not.toContain('packages: write')
    expect(pipeline['publish-container']).toContain('packages: write')
    const publish = pipeline['publish-container']
    const loginAt = publish.indexOf('run: make login')
    const pushAt = publish.indexOf('run: make publish-container')
    expect(loginAt).toBeGreaterThan(-1)
    expect(pushAt).toBeGreaterThan(loginAt)
    expect(publish).toContain('REGISTRY_USER: ${{ github.actor }}')
    expect(publish).toContain('REGISTRY_TOKEN: ${{ github.token }}')
    expect(publish).not.toContain('podman login')
    expect(publish).not.toContain('make build')
    expect(source).not.toContain('macos-latest')
    expect(source).not.toContain('contents: write')
    expect(source).not.toMatch(/\bgh release\b/)
    for (const name of jobNames) {
      expect(pipeline[name], name).toContain('runs-on: ubuntu-26.04')
    }
  })
})

describe('Makefile CI targets', () => {
  const source = makefile()
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const sdlc = readFileSync(new URL('../sdlc.mk', import.meta.url))

  it('includes the shared makefile byte for byte', () => {
    expect(createHash('sha256').update(sdlc).digest('hex')).toBe(SDLC_SHA256)
    const includeAt = source.indexOf('\ninclude sdlc.mk\n')
    expect(includeAt).toBeGreaterThan(-1)
    expect(source.slice(0, includeAt)).not.toMatch(/^[a-zA-Z0-9_-]+:/m)
    for (const name of ['help', 'version', 'ci', 'report', 'publish-tags', 'cleanup-container-versions', 'cleanup-github-releases', 'cleanup-actions-artifacts']) {
      expect(source, name).not.toMatch(new RegExp(`^${name}:`, 'm'))
    }
    expect(source).toContain('IMAGE ?= $(IMAGE_NAME)')
    expect(source).toContain('PACKAGE ?= $(OWNER)/$(NAME)')
    expect(source).toContain('KEEP_VERSIONS ?= 2')
    expect(source).not.toContain('host-checks')
    expect(source).not.toContain('prune-container-versions')
    expect(source).not.toContain('container-tags.mjs')
    expect(source).not.toContain('collect-report.mjs')
    expect(source).not.toContain('publish-github')
  })

  it('uses Podman in CI and on a laptop', () => {
    expect(source).toContain('NODE_VERSION ?= 24')
    expect(source).toContain('CI_IMAGE ?= localhost/$(NAME):ci')
    expect(source).toContain(`NAME ?= ${pkg.name}`)
    expect(source).toContain('IMAGE_NAME ?= ghcr.io/$(OWNER)/$(NAME)')
    expect(source).not.toMatch(/docker/i)
    expect(source).not.toContain('CONTAINER')
    expect(source).toContain('podman run')
    expect(source).toContain('podman build')
  })

  it('keeps the product block and uses it', () => {
    for (const key of ['NAME', 'PORT', 'DATA_FILE', 'DATA_ENV', 'API_PATH', 'SMOKE_NEEDLE']) {
      expect(source, key).toMatch(new RegExp(`^${key} \\?= \\S`, 'm'))
    }
    expect(source).toContain('PORT ?= 4174')
    expect(source).toContain('API_PATH ?= /api/tagebuch')
    expect(source).toContain('SMOKE_NEEDLE ?= eintraege')
    expect(source).toContain('DATA_ENV ?= ERNAEHRUNG_FILE')
    expect(targetChunk(source, 'run')).toContain('$(DATA_ENV)=/app/$(DATA_FILE)')
    const build = targetChunk(source, '_build')
    expect(build).toContain('$(API_PATH)')
    expect(build).toContain('$(SMOKE_NEEDLE)')
    expect(build).toContain('id="root"')
  })

  it('keeps local run on Podman without host Node', () => {
    const image = targetChunk(source, 'image')
    expect(image).toContain('podman build')
    expect(image).toContain('-t "$(CI_IMAGE)"')
    expect(image).toContain('-t "$(IMAGE)"')
    expect(image).not.toContain('npm')
    expect(targetChunk(source, 'run')).toContain('podman run')
    expect(targetChunk(source, 'run')).not.toContain('npm')
    expect(source).toContain('run: image')
    expect(source).not.toContain('npm-package')
    expect(source).not.toContain('publish-npm')
  })

  it('splits the branch pipeline into the job targets and always saves the image', () => {
    for (const name of jobNames) {
      if (name === 'report') continue
      expect(targetChunk(source, name), name).toContain('Match CI')
      expect(targetChunk(source, name), name).toContain(`SDLC_LOG,${name},_${name}`)
    }
    const setup = targetChunk(source, '_setup')
    expect(setup).toContain('$(NODE_RUN) npm ci')
    expect(setup).toContain('npm audit --audit-level=high')
    expect(setup).toContain('npm audit reported advisories; continuing')
    expect(setup).toContain('refs/tags/v*')
    expect(setup).toContain('package.json')
    expect(setup).toContain('tar -cf build/deps/node_modules.tar node_modules')
    expect(source.match(/\$\(NODE_RUN\) npm ci/g)).toHaveLength(1)
    const build = targetChunk(source, '_build')
    expect(build).toContain('$(THIS_MAKE) --no-print-directory smoke-linux-binary')
    expect(build).toContain('$(THIS_MAKE) --no-print-directory image')
    expect(build).toContain('podman save -o build/image/$(NAME)-image.tar "$(CI_IMAGE)"')
    expect(build).not.toContain('SAVE_IMAGE')
    expect(build).not.toContain('refs/heads')
    expect(build).not.toContain('refs/tags')
    expect(targetChunk(source, '_test')).toContain('$(NODE_RUN) npm test -- --coverage')
    expect(targetChunk(source, 'linux-binary')).toContain('$(NODE_RUN) npm run package:binary')
    expect(targetChunk(source, 'smoke-linux-binary')).toContain('node scripts/smoke-binary.mjs build/$(NAME)')
    expect(targetChunk(source, '_docs')).toContain('node scripts/render-docs.mjs')
    expect(targetChunk(source, '_docs')).toContain('build/docs')
  })

  it('publishes version-run and latest from make version and does not publish a GitHub release', () => {
    expect(source).not.toContain('macos-package')
    expect(source).not.toContain('publish-github')
    expect(source).not.toContain('npm-package')
    expect(source).not.toContain('publish-npm')
    expect(source).not.toContain('gh release')
    expect(source).not.toContain('npm publish')
    const publish = targetChunk(source, '_publish-container')
    expect(publish).toContain('build/publish-version.txt')
    expect(publish).toContain('$(THIS_MAKE) -s --no-print-directory version')
    expect(publish).toContain('$(THIS_MAKE) -s --no-print-directory publish-tags')
    expect(publish).toContain('podman push "$(IMAGE):$$tag"')
    expect(publish).not.toContain('for tag in "$$version" latest')
    expect(publish).not.toContain('edge')
    expect(publish).not.toContain('sha')
    expect(publish).not.toMatch(/\$\(MAKE\)/)
    expect(targetChunk(source, 'image')).not.toMatch(/\bpush\b/)
    const login = targetChunk(source, 'login')
    expect(login).toContain("podman login ghcr.io --username")
    expect(login).toContain('--password-stdin')
    expect(login).toContain('REGISTRY_USER')
    expect(login).toContain('REGISTRY_TOKEN')
    expect(login).not.toMatch(/\$\(MAKE\)/)
  })
})

describe('client package workflow', () => {
  const source = read('publish-client.yml')

  it('packs the client, creates a release, and publishes the package', () => {
    expect(files()).toEqual(['ci.yml', 'publish-client.yml'])
    expect(source).toContain('workflow_dispatch:')
    expect(source).toContain("tags:\n      - 'client-v*'")
    expect(source).not.toMatch(/branches:\s*\n\s*- ['"]\*\*['"]/)
    expect(source).not.toContain("'v*.*.*'")
    expect(source).toContain('npm pack --pack-destination /work/build ./client')
    expect(source).toContain('gh release create')
    expect(source).toContain('cd /work/client && npm publish --userconfig /tmp/ernaehrung-npmrc')
    expect(source).toContain('contents: write')
    expect(source).toContain('packages: write')
    expect(source).toContain('runs-on: ubuntu-26.04')
    expect(source).toContain('actions/checkout@v7')
    expect(source).toContain('node scripts/client-release.mjs')
    expect(source).toContain('podman run')
    expect(source).not.toContain('make publish-container')
    expect(source).not.toContain('actions/setup-node')
    expect(source).not.toMatch(/docker/i)
    expect(read('ci.yml')).not.toContain('npm publish')
    expect(read('ci.yml')).not.toContain('gh release create')
  })
})
