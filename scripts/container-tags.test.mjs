// id: ADR-0006
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  containerfileNodeVersion,
  formatGithubOutput,
  parseVersionTagList,
  resolveImageTags,
  selectNearestVersionTag,
} from './container-tags.mjs'

const sha = '0123456789abcdef0123456789abcdef01234567'

function publish(overrides = {}) {
  return resolveImageTags({
    imageName: 'ghcr.io/rbe/ernaehrung',
    ref: 'refs/heads/master',
    refName: 'master',
    sha,
    versionTag: 'v1.0.0',
    build: '42',
    defaultBranch: 'master',
    ...overrides,
  })
}

describe('nearest v* tag', () => {
  it('parses strict semver tags and their distance', () => {
    const tags = parseVersionTagList('v1.0.0 3\nv1.2 1\nv1.4.0-rc1 0\nv2.0.0 8\nnot-a-tag 1\n')
    expect(tags).toEqual([
      { name: 'v1.0.0', version: '1.0.0', distance: 3 },
      { name: 'v2.0.0', version: '2.0.0', distance: 8 },
    ])
  })

  it('uses the nearest reachable tag, including a tag on the commit', () => {
    const tags = [
      { name: 'v2.0.0', version: '2.0.0', distance: 4 },
      { name: 'v1.0.0', version: '1.0.0', distance: 0 },
      { name: 'v1.1.0', version: '1.1.0', distance: 2 },
    ]
    expect(selectNearestVersionTag(tags)).toMatchObject({ name: 'v1.0.0', distance: 0 })
  })

  it('prefers the ref name when several tags share the nearest distance', () => {
    const tags = [
      { name: 'v1.2.0', version: '1.2.0', distance: 0 },
      { name: 'v1.10.0', version: '1.10.0', distance: 0 },
    ]
    expect(selectNearestVersionTag(tags, { prefer: 'v1.2.0' }).name).toBe('v1.2.0')
  })

  it('picks the highest semver when the nearest tags are tied', () => {
    const tags = [
      { name: 'v1.2.0', version: '1.2.0', distance: 1 },
      { name: 'v1.10.0', version: '1.10.0', distance: 1 },
    ]
    expect(selectNearestVersionTag(tags).name).toBe('v1.10.0')
  })

  it('returns null when no v* tag is reachable', () => {
    expect(selectNearestVersionTag([])).toBeNull()
    expect(selectNearestVersionTag([{ name: 'v1.2', version: '', distance: 0 }])).toBeNull()
  })
})

describe('container image tags', () => {
  it('publishes version-run and latest from the nearest tag and the run number', () => {
    const result = publish({ imageName: 'ghcr.io/Rbe/Ernaehrung', version: '9.9.9' })
    expect(result.publish).toBe(true)
    expect(result.image).toBe('ghcr.io/rbe/ernaehrung')
    expect(result.version).toBe('1.0.0-42')
    expect(result.gitTag).toBe('v1.0.0')
    expect(result.tags).toEqual(['ghcr.io/rbe/ernaehrung:1.0.0-42', 'ghcr.io/rbe/ernaehrung:latest'])
    expect(result.tags).not.toContain('ghcr.io/rbe/ernaehrung:1.0.0')
    expect(result.tags).not.toContain('ghcr.io/rbe/ernaehrung:1.0')
    expect(result.tags).not.toContain('ghcr.io/rbe/ernaehrung:1')
  })

  it('uses the same tags for a v* tag push and does not publish the bare version', () => {
    const result = publish({
      ref: 'refs/tags/v1.2.3',
      refName: 'v1.2.3',
      versionTag: 'v1.2.3',
      build: '7',
      version: '1.2.3',
      manual: true,
    })
    expect(result.tags).toEqual(['ghcr.io/rbe/ernaehrung:1.2.3-7', 'ghcr.io/rbe/ernaehrung:latest'])
    expect(result.tags).not.toContain('ghcr.io/rbe/ernaehrung:1.2.3')
    expect(result.tags).not.toContain('ghcr.io/rbe/ernaehrung:v1.2.3')
  })

  it('publishes the same tags from main when main is the default branch', () => {
    const result = publish({ ref: 'refs/heads/main', refName: 'main', defaultBranch: 'main' })
    expect(result.publish).toBe(true)
    expect(result.tags).toEqual(['ghcr.io/rbe/ernaehrung:1.0.0-42', 'ghcr.io/rbe/ernaehrung:latest'])
  })

  it('does not publish main when the default branch is master', () => {
    const result = publish({
      ref: 'refs/heads/main',
      refName: 'main',
      defaultBranch: 'master',
      versionTag: '',
      build: '',
    })
    expect(result.publish).toBe(false)
    expect(result.tags).toEqual([])
  })

  it('publishes a manual run with the same version tag, not a branch tag', () => {
    const result = publish({
      ref: 'refs/heads/feature/pipeline-jobs',
      refName: 'feature/pipeline-jobs',
      manual: true,
      defaultBranch: 'master',
    })
    expect(result.publish).toBe(true)
    expect(result.tags).toEqual(['ghcr.io/rbe/ernaehrung:1.0.0-42', 'ghcr.io/rbe/ernaehrung:latest'])
  })

  it('fails the publish when no v* tag is available', () => {
    expect(() => publish({ versionTag: '', version: '1.0.0' })).toThrow(/no v\* tag; refusing to invent a version/)
    expect(() => publish({ versionTag: 'v1.2.3-rc1', version: '1.2.3' })).toThrow(/refusing to invent a version/)
  })

  it('fails the publish when the GitHub run number is missing', () => {
    expect(() => publish({ build: '' })).toThrow(/Missing GitHub run number/)
    expect(() => publish({ build: '0' })).toThrow(/Missing GitHub run number/)
  })

  it('does not publish pull requests', () => {
    const result = publish({ ref: 'refs/pull/9/merge', refName: '9/merge', versionTag: '', build: '' })
    expect(result.publish).toBe(false)
    expect(result.tags).toEqual([])
    expect(formatGithubOutput(result)).toContain('publish=false')
    expect(formatGithubOutput(result)).toContain('tags=\n')
  })

  it('records the git tag and the run number', () => {
    const output = formatGithubOutput(publish())
    expect(output).toContain('version=1.0.0-42\n')
    expect(output).toContain('git_tag=v1.0.0\n')
    expect(output).toContain('build=42\n')
    expect(output).toContain('tags=ghcr.io/rbe/ernaehrung:1.0.0-42,ghcr.io/rbe/ernaehrung:latest\n')
  })

  it('does not name an edge, sha, or branch tag', () => {
    const source = readFileSync(new URL('./container-tags.mjs', import.meta.url), 'utf8')
    expect(source).not.toContain('edge')
    expect(source).not.toContain('sha-')
    expect(source).not.toContain('branch-')
    const tags = publish().tags.join('\n')
    expect(tags).not.toContain('edge')
    expect(tags).not.toContain('sha-')
    expect(tags).not.toContain('branch-')
  })

  it('reads NODE_VERSION from the Containerfile', () => {
    expect(containerfileNodeVersion('ARG NODE_VERSION=24\nFROM node:${NODE_VERSION}-bookworm-slim\n')).toBe('24')
    expect(() => containerfileNodeVersion('FROM node:24\n')).toThrow(/NODE_VERSION/)
  })
})
