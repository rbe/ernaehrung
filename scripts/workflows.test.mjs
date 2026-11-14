import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const workflowDir = new URL('../.github/workflows/', import.meta.url)

const jobNames = [
  'setup',
  'build',
  'test',
  'docs',
  'publish-container',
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
    everyBranch: /branches:[\s\S]*?['"]\*\*['"]/.test(on),
    masterOnly: /branches:\s*\[master\]/.test(on),
    tags: /tags:[\s\S]*?['"]v\*\.\*\.\*['"]/.test(on),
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
    expect(on.masterOnly).toBe(false)
    expect(on.tags).toBe(true)
    expect(source).toContain('type: choice')
    for (const name of jobNames) expect(source).toContain(`- ${name}`)
  })

  it('runs the jobs in order and each job calls make with its own name', () => {
    expect(Object.keys(pipeline)).toEqual(jobNames)
    const makes = [...source.matchAll(/^\s*run: make (\S+)\s*$/gm)].map((match) => match[1])
    expect(makes).toEqual([...jobNames.slice(0, -1), 'prune-container-versions', 'report'])
    for (const name of jobNames) {
      expect(pipeline[name], name).toMatch(new RegExp(`^\\s*run: make ${name}\\s*$`, 'm'))
    }
    expect(source).not.toMatch(/make host-checks|make ci\b|make npm-tarball|make npm-publish|make macos-binary|make ci-image|make release-assets/)
    expect(source).not.toContain('npm-package')
    expect(source).not.toContain('publish-npm')
    expect(source).not.toContain('publish-github')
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
    expect(env).toContain('IMAGE_NAME: ghcr.io/rbe/ernaehrung')
    expect(env).toContain('NODE_VERSION: "24"')
    expect(source.match(/IMAGE_NAME:/g)).toEqual(['IMAGE_NAME:'])
    expect(source.match(/NODE_VERSION:/g)).toEqual(['NODE_VERSION:'])
    expect(source).toContain('${IMAGE_NAME%%/*}')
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
    expect(pipeline.setup).toContain('name: node-modules')
    expect(pipeline.setup).toContain('actions/upload-artifact@v7')
    expect(pipeline.build).toContain('name: node-modules')
    expect(pipeline.build).toContain('actions/download-artifact@v8')
    expect(pipeline.build).toContain('name: build')
    expect(pipeline.build).not.toContain('name: dist')
    expect(pipeline.build).toContain('needs: setup')
    expect(pipeline.test).toContain('needs: setup')
    expect(pipeline.test).toContain('name: node-modules')
    expect(pipeline.test).toContain('name: test-output')
    expect(pipeline.docs).toContain('needs: setup')
    expect(pipeline.docs).not.toContain('needs: [')
    expect(pipeline.docs).not.toContain('name: node-modules')
    expect(pipeline.docs).toContain('name: docs')
    expect(pipeline.docs).toContain('path: build/docs')
    expect(pipeline['publish-container']).toContain('needs: [build, test]')
    expect(pipeline['publish-container']).not.toContain('name: docs')
    expect(pipeline['publish-container']).not.toContain('name: node-modules')
    expect(pipeline['publish-container']).toContain('name: build')
    expect(pipeline['publish-container']).not.toContain('make build')
    expect(pipeline.report).toContain('needs: [setup, build, test, docs, publish-container]')
    expect(pipeline.report).toContain('name: test-output')
    expect(pipeline.report).not.toContain('name: docs')
    expect(pipeline.report).toContain('pattern: trace-*')
    expect(pipeline.report).toContain('name: report')
    expect(pipeline.report).toContain('path: build/report')
    expect(pipeline.report).not.toContain('npm test')
    expect(pipeline.report).not.toContain('make build')
    expect(source).not.toContain('macos-package')
    expect(pipeline['publish-container']).not.toContain('needs.publish-container')
    expect(pipeline['publish-container']).not.toContain('needs.report')
    for (const name of jobNames) {
      if (name === 'report') continue
      expect(pipeline[name], name).toContain(`name: trace-${name}`)
      expect(pipeline[name], name).toContain('if: always()')
    }
  })

  it('publishes the default branch and a manual job, and not any other branch', () => {
    for (const name of ['setup', 'build', 'test', 'docs']) {
      expect(pipeline[name], name).toContain("github.event_name == 'push'")
      expect(pipeline[name], name).toContain(`inputs.job == '${name}'`)
      expect(pipeline[name], name).not.toContain('refs/tags/v')
      expect(pipeline[name], name).not.toContain('github.event.repository.default_branch')
    }
    expect(pipeline['publish-container']).toContain("inputs.job == 'publish-container'")
    expect(pipeline['publish-container']).toContain("github.event_name == 'workflow_dispatch'")
    expect(pipeline['publish-container']).toContain("github.ref == format('refs/heads/{0}', github.event.repository.default_branch)")
    expect(pipeline['publish-container']).toContain("startsWith(github.ref, 'refs/tags/v')")
    expect(pipeline['publish-container']).not.toContain("github.ref == 'refs/heads/master'")
    expect(pipeline['publish-container']).not.toContain("github.ref == 'refs/heads/main'")
    expect(pipeline.setup).toContain("inputs.job == 'publish-container'")
    expect(pipeline.build).toContain("inputs.job == 'publish-container'")
    expect(pipeline.build).toContain('SAVE_IMAGE')
    expect(pipeline.test).toContain("inputs.job == 'publish-container'")
    expect(pipeline.docs).not.toContain("inputs.job == 'publish-container'")
    expect(pipeline['publish-container']).toContain("needs.build.result == 'success'")
    expect(pipeline['publish-container']).toContain("needs.test.result == 'success'")
    expect(pipeline['publish-container']).not.toContain('needs.report.result')
  })

  it('runs report last and still runs when publish is skipped or fails', () => {
    expect(Object.keys(pipeline).at(-1)).toBe('report')
    const reportIf = pipeline.report.split('runs-on:')[0]
    expect(reportIf).toContain('always()')
    expect(reportIf).toContain("github.event_name == 'push'")
    expect(reportIf).toContain("github.event_name == 'workflow_dispatch'")
    expect(reportIf).not.toContain('github.event.repository.default_branch')
    expect(reportIf).not.toContain('refs/tags/v')
    expect(reportIf).toContain('!cancelled()')
    expect(reportIf).not.toContain("needs.publish-container.result == 'success'")
    expect(reportIf).not.toContain("needs.publish-container.result == 'failure'")
    expect(reportIf).not.toContain("needs.publish-container.result == 'skipped'")
    expect(reportIf).not.toContain("needs.test.outputs.reports == 'true'")
    expect(pipeline.report).toContain('needs.test.outputs.reports')
    expect(pipeline.report).toContain('if: always()')
  })

  it('names only these jobs in the pipeline docs', () => {
    for (const file of ['../AGENTS.md', '../README.md', '../docs/pipeline-rules.md', '../docs/pipeline.md']) {
      const text = readFileSync(new URL(file, import.meta.url), 'utf8')
      expect(text, file).not.toContain('npm-package')
      expect(text, file).not.toContain('publish-npm')
      expect(text, file).not.toContain('publish-github')
      for (const name of jobNames) expect(text, `${file} ${name}`).toContain(name)
    }
  })

  it('records test output in the report and keeps a lost test artifact visible', () => {
    expect(pipeline.test).toContain('reports: ${{ steps.reports.outputs.reports }}')
    expect(pipeline.report).toContain('continue-on-error: true')
    expect(pipeline.report).not.toContain("needs.test.outputs.reports == 'true'")
    const collector = readFileSync(new URL('../scripts/collect-report.mjs', import.meta.url), 'utf8')
    expect(collector).toContain('report skipped: no coverage or test output')
    expect(collector).toContain('test wrote a report, and report could not download it')
  })

  it('keeps publish permissions on the publish jobs', () => {
    expect(pipeline.setup).not.toContain('packages: write')
    expect(pipeline.build).not.toContain('packages: write')
    expect(pipeline.test).not.toContain('packages: write')
    expect(pipeline.docs).not.toContain('packages: write')
    expect(pipeline.report).not.toContain('packages: write')
    expect(pipeline['publish-container']).toContain('packages: write')
    expect(pipeline['publish-container']).toContain('podman login')
    expect(pipeline['publish-container']).toContain('--password-stdin')
    expect(pipeline['publish-container']).toContain('MANUAL_PUBLISH')
    expect(pipeline['publish-container']).not.toContain('make build')
    expect(source).not.toContain('macos-latest')
    expect(source).not.toContain('contents: write')
    expect(source).not.toMatch(/\bgh release\b/)
    for (const name of jobNames) {
      expect(pipeline[name], name).toContain('runs-on: ubuntu-26.04')
    }
  })

  it('prunes older package versions after a successful push and not otherwise', () => {
    expect(Object.keys(pipeline)).toEqual(jobNames)
    const publish = pipeline['publish-container']
    const pushAt = publish.indexOf('run: make publish-container')
    const pruneAt = publish.indexOf('run: make prune-container-versions')
    expect(pushAt).toBeGreaterThan(-1)
    expect(pruneAt).toBeGreaterThan(pushAt)
    const pruneStep = publish.split('name: Delete older package versions')[1].split('name: Keep the GHCR login log')[0]
    expect(pruneStep).toContain('run: make prune-container-versions')
    expect(pruneStep).toContain('GHCR_TOKEN: ${{ secrets.GITHUB_TOKEN }}')
    expect(pruneStep).not.toContain('if:')
    expect(publish).toContain('github.run_number')
    expect(publish).toContain('fetch-depth: 0')
    expect(publish).toContain('fetch-tags: true')
    expect(publish).not.toContain('github.run_id')
    expect(publish).toContain("startsWith(github.ref, 'refs/tags/v')")
    for (const name of jobNames) {
      if (name === 'publish-container') continue
      expect(pipeline[name], name).not.toContain('prune-container-versions')
      expect(pipeline[name], name).not.toContain('fetch-depth:')
    }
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

describe('Makefile CI targets', () => {
  const source = makefile()
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

  it('uses Podman in CI and on a laptop', () => {
    expect(source).toContain('NODE_VERSION ?= 24')
    expect(source).toContain('CI_IMAGE ?= localhost/$(NAME):ci')
    expect(source).toContain(`NAME ?= ${pkg.name}`)
    expect(source).not.toMatch(/docker/i)
    expect(source).not.toContain('CONTAINER')
    expect(targetChunk(source, 'help')).toContain('Match CI')
    expect(targetChunk(source, 'help')).toContain('Podman is the only container engine, on a laptop and in CI.')
    expect(targetChunk(source, 'help')).toContain('make ci is a branch push through report. It does not publish.')
    expect(targetChunk(source, 'help')).toContain('A push to master or main runs publish-container. Any other branch stops before publish.')
    expect(targetChunk(source, 'help')).toContain('workflow_dispatch can start publish-container, and that run publishes.')
    expect(targetChunk(source, 'help')).toContain('report is the last step. It still runs when publish is skipped or fails.')
    expect(targetChunk(source, 'help')).toContain('The pipeline does not publish a GitHub release.')
    expect(targetChunk(source, 'help')).toContain('A published image is tagged <version>-<run> from the nearest v* tag, and latest moves to that image.')
    expect(targetChunk(source, 'help')).toContain('The run number is the GitHub run number. There is no edge tag, no sha tag, and no bare version tag.')
    expect(targetChunk(source, 'help')).toContain('If the commit has no reachable v* tag, publish fails instead of inventing a version.')
    expect(targetChunk(source, 'help')).toContain('prune-container-versions keeps that published version and one former package version.')
    expect(targetChunk(source, 'help')).toContain('If publish is skipped or fails, prune-container-versions does not delete package versions.')
  })

  it('keeps the product block and uses it', () => {
    for (const key of ['NAME', 'PORT', 'DEV_PORT', 'DATA_FILE', 'DATA_ENV', 'API_PATH', 'SMOKE_NEEDLE']) {
      expect(source, key).toMatch(new RegExp(`^${key} \\?= \\S`, 'm'))
    }
    expect(targetChunk(source, 'help')).toContain('$(DEV_PORT)')
    expect(targetChunk(source, 'help')).toContain('$(DATA_FILE)')
    expect(targetChunk(source, 'run')).toContain('$(DATA_ENV)=/app/$(DATA_FILE)')
    const smoke = targetChunk(source, 'smoke-image')
    expect(smoke).toContain('$(API_PATH)')
    expect(smoke).toContain('$(SMOKE_NEEDLE)')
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
    expect(source).toContain('ci: host-checks')
    expect(source).toContain('host-checks: setup build test docs report')
    expect(source).not.toContain('npm-package')
    expect(source).not.toContain('publish-npm')
  })

  it('splits the branch pipeline into the job targets', () => {
    for (const name of jobNames) {
      expect(targetChunk(source, name), name).toContain('Match CI')
    }
    expect(targetChunk(source, 'setup')).toContain('$(MAKE) npm-ci')
    expect(targetChunk(source, 'setup')).toContain('$(MAKE) audit')
    expect(targetChunk(source, 'audit')).toContain('npm audit --audit-level=high')
    expect(targetChunk(source, 'audit')).toContain('npm audit reported advisories; continuing')
    expect(targetChunk(source, 'npm-ci')).toContain('$(NODE_RUN) npm ci')
    expect(source.match(/\$\(NODE_RUN\) npm ci/g)).toHaveLength(1)
    expect(targetChunk(source, 'build')).toContain('$(MAKE) smoke-linux-binary')
    expect(targetChunk(source, 'build')).toContain('$(MAKE) smoke-image')
    expect(targetChunk(source, 'build')).toContain('refs/tags/v*')
    expect(targetChunk(source, 'build')).toContain('refs/heads/master')
    expect(targetChunk(source, 'build')).toContain('refs/heads/main')
    expect(targetChunk(source, 'build')).toContain('SAVE_IMAGE')
    expect(targetChunk(source, 'build')).toContain('$(MAKE) image-save')
    expect(source).toContain('-e DEFAULT_BRANCH')
    expect(targetChunk(source, 'test')).toContain('$(NODE_RUN) npm test -- --coverage')
    expect(targetChunk(source, 'linux-binary')).toContain('$(NODE_RUN) npm run package:binary')
    expect(targetChunk(source, 'report')).toContain('node scripts/collect-report.mjs')
    expect(targetChunk(source, 'report')).toContain('build/report/logs/report.log')
    expect(targetChunk(source, 'docs')).toContain('node scripts/render-docs.mjs')
    expect(targetChunk(source, 'docs')).toContain('build/docs')
  })

  it('builds the CI image once and smokes that image', () => {
    expect(source).toContain('ci-image: smoke-image')
    expect(source).toContain('smoke-image: image')
    expect(targetChunk(source, 'image')).not.toMatch(/\bpush\b/)
    expect(targetChunk(source, 'smoke-image')).toContain('id="root"')
    expect(targetChunk(source, 'smoke-image')).toContain('podman run')
    expect(targetChunk(source, 'smoke-image')).not.toContain('podman build')
    expect(targetChunk(source, 'resolve-ghcr-tags')).toContain('node scripts/container-tags.mjs')
    expect(targetChunk(source, 'image-save')).toContain('podman save -o $(IMAGE_TAR)')
    expect(targetChunk(source, 'image-load')).toContain('podman load -i')
    const push = targetChunk(source, 'image-push')
    expect(push).toContain('Refusing to push')
    expect(push).toContain('podman push')
    expect(targetChunk(source, 'publish-container')).toContain('node scripts/container-tags.mjs')
    expect(targetChunk(source, 'publish-container')).toContain('-v $${GITHUB_OUTPUT}:$${GITHUB_OUTPUT}')
    expect(targetChunk(source, 'resolve-ghcr-tags')).toContain('-v $${GITHUB_OUTPUT}:$${GITHUB_OUTPUT}')
    expect(targetChunk(source, 'publish-container')).toContain('$(MAKE) image-push')
    expect(targetChunk(source, 'publish-container')).toContain('$(MAKE) ci-image')
    expect(targetChunk(source, 'publish-container').split('\n')[0]).toContain('version-tags')
    expect(targetChunk(source, 'resolve-ghcr-tags').split('\n')[0]).toContain('version-tags')
    expect(targetChunk(source, 'version-tags')).toContain("git tag --merged HEAD --list 'v*'")
    expect(targetChunk(source, 'publish-container')).toContain('GITHUB_RUN_NUMBER')
    expect(targetChunk(source, 'publish-container')).toContain('VERSION_TAGS_FILE=/work/build/publish/version-tags.txt')
    expect(targetChunk(source, 'publish-container')).not.toContain('edge')
    expect(targetChunk(source, 'publish-container')).not.toContain('sha-')
  })

  it('publishes the container and does not publish a GitHub release', () => {
    expect(source).not.toContain('macos-package')
    expect(source).not.toContain('publish-github')
    expect(source).not.toContain('npm-package')
    expect(source).not.toContain('publish-npm')
    expect(source).not.toContain('npm-tarball')
    expect(source).not.toContain('npm-publish')
    expect(source).not.toContain('release-assets')
    expect(source).not.toContain('release-notes')
    expect(source).not.toContain('gh release')
    expect(source).not.toContain('npm publish')
    const container = targetChunk(source, 'publish-container')
    expect(container).toContain('build/publish/container.txt')
    expect(container).toContain('outcome=pushed')
    const prune = targetChunk(source, 'prune-container-versions')
    expect(prune).toContain('scripts/prune-container-versions.mjs')
    expect(prune).toContain('prune-container-versions needs the GitHub token')
    expect(prune).toContain('GHCR_TOKEN')
    expect(source).not.toContain('edge:')
  })
})
