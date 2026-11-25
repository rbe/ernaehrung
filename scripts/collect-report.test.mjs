// id: ADR-0006
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  collectReport,
  explainContainerPublish,
  explainPrune,
  MISSING_QUALITY,
  LOST_TEST_OUTPUT,
} from './collect-report.mjs'

const roots = []
const sha = '0123456789abcdef0123456789abcdef01234567'

afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
  roots.length = 0
})

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'ernaehrung-report-'))
  roots.push(root)
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'ernaehrung', version: '1.0.0' }))
  writeFileSync(path.join(root, 'Containerfile'), 'ARG NODE_VERSION=24\n')
  return root
}

function write(root, relative, text) {
  const file = path.join(root, relative)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, text)
}

function context(values) {
  return Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
}

describe('publish explanations', () => {
  it('explains a skipped container publish on a feature branch', () => {
    const text = explainContainerPublish({
      EVENT_NAME: 'push',
      REF: 'refs/heads/feature/pipeline',
      REF_NAME: 'feature/pipeline',
      DEFAULT_BRANCH: 'master',
      RESULT_BUILD: 'success',
      RESULT_TEST: 'success',
      RESULT_PUBLISH_CONTAINER: 'skipped',
    }).text
    expect(text).toContain('Skipped.')
    expect(text).toContain('feature/pipeline')
    expect(text).toContain('stops before publish')
  })

  it('explains a failed container publish', () => {
    const text = explainContainerPublish(
      {
        EVENT_NAME: 'push',
        REF: 'refs/heads/master',
        REF_NAME: 'master',
        DEFAULT_BRANCH: 'master',
        RESULT_BUILD: 'success',
        RESULT_TEST: 'success',
        RESULT_PUBLISH_CONTAINER: 'failure',
      },
      { reason: 'podman push failed' },
    ).text
    expect(text).toContain('publish-container failed')
    expect(text).toContain('podman push failed')
  })

  it('explains a manual publish skipped when test did not succeed', () => {
    const text = explainContainerPublish({
      EVENT_NAME: 'workflow_dispatch',
      INPUT_JOB: 'publish-container',
      REF: 'refs/heads/feature/pipeline',
      REF_NAME: 'feature/pipeline',
      DEFAULT_BRANCH: 'master',
      RESULT_BUILD: 'success',
      RESULT_TEST: 'failure',
      RESULT_PUBLISH_CONTAINER: 'skipped',
    }).text
    expect(text).toContain('Skipped.')
    expect(text).toContain('test result was failure')
  })
})

describe('collectReport', () => {
  it('collects a branch run when publish is skipped', () => {
    const root = fixture()
    write(
      root,
      'build/incoming/context.env',
      context({
        EVENT_NAME: 'push',
        REF: 'refs/heads/feature/container-only',
        REF_NAME: 'feature/container-only',
        SHA: sha,
        DEFAULT_BRANCH: 'master',
        NODE_VERSION: '24',
        IMAGE_NAME: 'ghcr.io/rbe/ernaehrung',
        RESULT_SETUP: 'success',
        RESULT_BUILD: 'success',
        RESULT_TEST: 'success',
        RESULT_DOCS: 'success',
        RESULT_PUBLISH_CONTAINER: 'skipped',
        SERVER_URL: 'https://github.com',
        REPOSITORY: 'rbe/ernaehrung',
        RUN_ID: '42',
      }),
    )
    write(root, 'build/logs/build.log', 'smoke-linux-binary\nImage smoke passed\n')
    write(
      root,
      'build/status/build.txt',
      'node=24\nimage=ghcr.io/rbe/ernaehrung\nimage_saved=false\nlinux_binary=present\n',
    )
    write(root, 'build/logs/docs.log', 'Rendered 2 docs page(s) to build/docs\n')
    write(
      root,
      'build/test-results.json',
      JSON.stringify({
        numTotalTests: 4,
        numPassedTests: 3,
        numFailedTests: 1,
        numPendingTests: 0,
        numTotalTestSuites: 2,
        success: false,
        testResults: [
          {
            assertionResults: [
              { fullName: 'api keeps entries', status: 'failed', failureMessages: ['expected 1 to be 2'] },
            ],
          },
        ],
      }),
    )
    write(
      root,
      'build/coverage/coverage-summary.json',
      JSON.stringify({
        total: {
          lines: { total: 10, covered: 8, pct: 80 },
          statements: { pct: 70 },
          functions: { pct: 60 },
          branches: { pct: 50 },
        },
      }),
    )

    const result = collectReport(root)
    const index = readFileSync(result.index, 'utf8')
    expect(result.exitCode).toBe(0)
    expect(index).toContain('Failed: none.')
    expect(index).toContain('publish-container')
    expect(index).not.toContain('npm-package')
    expect(index).not.toContain('publish-npm')
    expect(index).toContain('stops before publish')
    expect(index).toContain('skipped or fails')
    expect(index).toContain('Tests: 3 passed, 1 failed, 0 pending, 4 total.')
    expect(index).toContain('api keeps entries')
    expect(index).toContain('expected 1 to be 2')
    expect(index).toContain('lines 80% (8/10)')
    expect(index).toContain('Image archive saved: false')
    expect(index).toContain('Linux binary: present')
    expect(index).toContain('Rendered 2 docs page(s)')
    expect(index).toContain('Resolved tags for this ref: none (publish=false).')
    expect(index).toContain('does not create or update a GitHub release')
    expect(index).toContain('not a GitHub release')
    expect(index).toContain('https://github.com/rbe/ernaehrung/actions/runs/42')
    expect(index).toContain('logs/build.log')
    expect(readFileSync(path.join(root, 'build/report/logs/build.log'), 'utf8')).toContain('Image smoke passed')
    expect(readFileSync(path.join(root, 'build/report/coverage/coverage-summary.json'), 'utf8')).toContain('"pct":80')
    const summary = JSON.parse(readFileSync(path.join(root, 'build/report/summary.json'), 'utf8'))
    expect(summary.githubRelease).toBe('not published')
    expect(summary.container.state).toBe('skipped')
    expect(summary.npm).toBeUndefined()
    expect(summary.jobs.map((job) => job.name)).toEqual(['setup', 'build', 'test', 'docs', 'publish-container'])
  })

  it('records pushed image tags on a default-branch push', () => {
    const root = fixture()
    write(
      root,
      'build/incoming/context.env',
      context({
        EVENT_NAME: 'push',
        REF: 'refs/heads/master',
        REF_NAME: 'master',
        SHA: sha,
        DEFAULT_BRANCH: 'master',
        NODE_VERSION: '24',
        IMAGE_NAME: 'ghcr.io/rbe/ernaehrung',
        RESULT_SETUP: 'success',
        RESULT_BUILD: 'success',
        RESULT_TEST: 'success',
        RESULT_DOCS: 'success',
        RESULT_PUBLISH_CONTAINER: 'success',
      }),
    )
    write(
      root,
      'build/incoming/traces/trace-publish-container/container.txt',
      'version=1.0.0-42\npublish=true\nimage=ghcr.io/rbe/ernaehrung\ntags=ghcr.io/rbe/ernaehrung:1.0.0-42,ghcr.io/rbe/ernaehrung:latest\ngit_tag=v1.0.0\nbuild=42\noutcome=pushed\n',
    )
    write(
      root,
      'build/incoming/traces/trace-publish-container/prune.txt',
      'image=ghcr.io/rbe/ernaehrung\ncurrent=1.0.0-42\nkept=2\ndeleted=3\n',
    )
    write(
      root,
      'build/incoming/traces/trace-publish-container/publish-container.log',
      'podman push ghcr.io/rbe/ernaehrung:1.0.0-42\n',
    )

    const result = collectReport(root)
    const index = readFileSync(result.index, 'utf8')
    expect(index).toContain('Pushed ghcr.io/rbe/ernaehrung:1.0.0-42, ghcr.io/rbe/ernaehrung:latest.')
    expect(index).toContain(
      'Resolved tags for this ref: ghcr.io/rbe/ernaehrung:1.0.0-42, ghcr.io/rbe/ernaehrung:latest (publish=true).',
    )
    expect(index).toContain('Package cleanup kept 2 package versions and deleted 3 older package versions.')
    expect(index).not.toContain('edge')
    expect(index).not.toContain('sha-')
    expect(index).toContain('container tag, not a GitHub release')
    expect(index).not.toContain('publish-npm')
    expect(index).not.toContain('gh release')
  })

  it('records a manual container publish', () => {
    const root = fixture()
    write(
      root,
      'build/publish/container.txt',
      'version=1.0.0-7\npublish=true\ntags=ghcr.io/rbe/ernaehrung:1.0.0-7,ghcr.io/rbe/ernaehrung:latest\ngit_tag=v1.0.0\nbuild=7\noutcome=pushed\n',
    )
    const result = collectReport(root, {
      EVENT_NAME: 'workflow_dispatch',
      INPUT_JOB: 'publish-container',
      REF: 'refs/heads/feature/pipeline',
      REF_NAME: 'feature/pipeline',
      SHA: sha,
      DEFAULT_BRANCH: 'master',
      RESULT_BUILD: 'success',
      RESULT_TEST: 'success',
      RESULT_PUBLISH_CONTAINER: 'success',
    })
    const index = readFileSync(result.index, 'utf8')
    expect(index).toContain('Pushed ghcr.io/rbe/ernaehrung:1.0.0-7, ghcr.io/rbe/ernaehrung:latest.')
    expect(index).not.toContain('sha-')
    expect(index).not.toContain('branch-')
    expect(index).not.toContain('publish-npm')
  })

  it('still writes a report when coverage and test output are missing', () => {
    const root = fixture()
    const result = collectReport(root)
    const index = readFileSync(result.index, 'utf8')
    expect(result.exitCode).toBe(0)
    expect(index).toContain(MISSING_QUALITY)
    expect(index).toContain('does not create or update a GitHub release')
    expect(index).toContain('publish-container did not run')
  })

  it('writes the report and fails when a push lost the test artifact', () => {
    const root = fixture()
    const result = collectReport(root, {
      EVENT_NAME: 'push',
      REF: 'refs/heads/master',
      REF_NAME: 'master',
      SHA: sha,
      DEFAULT_BRANCH: 'master',
      TEST_REPORTS: 'true',
      RESULT_TEST: 'success',
      RESULT_PUBLISH_CONTAINER: 'skipped',
      RESULT_BUILD: 'failure',
    })
    const index = readFileSync(result.index, 'utf8')
    expect(result.exitCode).toBe(1)
    expect(index).toContain(LOST_TEST_OUTPUT)
    expect(index).toContain(MISSING_QUALITY)
    expect(fsExists(result.index)).toBe(true)
  })

  it('keeps the tail of a failed build log', () => {
    const root = fixture()
    const lines = Array.from({ length: 50 }, (_, index) => `build line ${index}`)
    lines.push('linux binary smoke failed')
    write(root, 'build/logs/build.log', `${lines.join('\n')}\n`)
    const result = collectReport(root, {
      EVENT_NAME: 'push',
      REF: 'refs/heads/master',
      REF_NAME: 'master',
      SHA: sha,
      DEFAULT_BRANCH: 'master',
      RESULT_BUILD: 'failure',
      RESULT_TEST: 'skipped',
      RESULT_PUBLISH_CONTAINER: 'skipped',
      GIT_VERSION_TAG: 'v1.0.0',
      RUN_NUMBER: '15',
    })
    const index = readFileSync(result.index, 'utf8')
    expect(index).toContain('linux binary smoke failed')
    expect(index).not.toContain('build line 0')
    expect(index).toContain('Skipped. build result was failure.')
    expect(index).toContain('ghcr.io/rbe/ernaehrung:1.0.0-15')
    expect(index).toContain('ghcr.io/rbe/ernaehrung:latest')
    expect(index).not.toContain(':edge')
    expect(index).not.toContain('sha-')
    expect(index).toContain('Those tags were not pushed.')
  })

  it('does not invent image tags when no v* tag was recorded', () => {
    const root = fixture()
    const result = collectReport(root, {
      EVENT_NAME: 'push',
      REF: 'refs/heads/master',
      REF_NAME: 'master',
      SHA: sha,
      DEFAULT_BRANCH: 'master',
      RESULT_BUILD: 'success',
      RESULT_TEST: 'success',
      RESULT_PUBLISH_CONTAINER: 'failure',
    })
    const index = readFileSync(result.index, 'utf8')
    expect(index).toContain('no v* tag; refusing to invent a version')
    expect(index).not.toContain(':edge')
    expect(index).not.toContain('sha-')
    expect(index).not.toContain('Package cleanup')
  })

  it('describes a cleanup that kept one version', () => {
    expect(explainPrune({ kept: '1', deleted: '0', current: '1.0.0-1' })).toBe(
      'Package cleanup kept 1 package version and deleted nothing. The current tag is 1.0.0-1.',
    )
    expect(explainPrune({})).toBe('')
  })
})

function fsExists(file) {
  try {
    readFileSync(file)
    return true
  } catch {
    return false
  }
}
