import { describe, expect, it } from 'vitest'
import { containerfileNodeVersion, formatGithubOutput, resolveImageTags } from './container-tags.mjs'

const sha = '0123456789abcdef0123456789abcdef01234567'

describe('container image tags', () => {
  it('publishes a release tag that matches package.json', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/Rbe/Ernaehrung',
      ref: 'refs/tags/v1.2.3',
      refName: 'v1.2.3',
      sha,
      version: '1.2.3',
    })
    expect(result.publish).toBe(true)
    expect(result.image).toBe('ghcr.io/rbe/ernaehrung')
    expect(result.tags).toEqual([
      'ghcr.io/rbe/ernaehrung:1.2.3',
      'ghcr.io/rbe/ernaehrung:1.2',
      'ghcr.io/rbe/ernaehrung:1',
      'ghcr.io/rbe/ernaehrung:latest',
    ])
  })

  it('rejects a tag that does not match package.json', () => {
    expect(() =>
      resolveImageTags({
        imageName: 'ghcr.io/rbe/ernaehrung',
        ref: 'refs/tags/v1.2.3',
        refName: 'v1.2.3',
        sha,
        version: '1.0.0',
      }),
    ).toThrow(/does not match/)
  })

  it('publishes edge from master when that is the default branch', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/heads/master',
      refName: 'master',
      sha,
      version: '1.0.0',
      defaultBranch: 'master',
    })
    expect(result.publish).toBe(true)
    expect(result.tags).toEqual([
      'ghcr.io/rbe/ernaehrung:edge',
      'ghcr.io/rbe/ernaehrung:sha-0123456789ab',
    ])
  })

  it('publishes edge and a commit tag from main when main is the default branch', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/heads/main',
      refName: 'main',
      sha,
      version: '1.0.0',
      defaultBranch: 'main',
    })
    expect(result.publish).toBe(true)
    expect(result.tags).toEqual([
      'ghcr.io/rbe/ernaehrung:edge',
      'ghcr.io/rbe/ernaehrung:sha-0123456789ab',
    ])
  })

  it('does not publish main when the default branch is master', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/heads/main',
      refName: 'main',
      sha,
      version: '1.0.0',
      defaultBranch: 'master',
    })
    expect(result.publish).toBe(false)
    expect(result.tags).toEqual([])
  })

  it('publishes edge and a commit tag from master', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/heads/master',
      refName: 'master',
      sha,
      version: '1.0.0',
    })
    expect(result.publish).toBe(true)
    expect(result.tags).toEqual([
      'ghcr.io/rbe/ernaehrung:edge',
      'ghcr.io/rbe/ernaehrung:sha-0123456789ab',
    ])
  })

  it('publishes a manual run of a branch that is not master', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/heads/feature/pipeline-jobs',
      refName: 'feature/pipeline-jobs',
      sha,
      version: '1.0.0',
      manual: true,
    })
    expect(result.publish).toBe(true)
    expect(result.tags).toEqual([
      'ghcr.io/rbe/ernaehrung:sha-0123456789ab',
      'ghcr.io/rbe/ernaehrung:branch-feature-pipeline-jobs',
    ])
  })

  it('keeps the release tags when a manual run is already a version tag', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/tags/v1.2.3',
      refName: 'v1.2.3',
      sha,
      version: '1.2.3',
      manual: true,
    })
    expect(result.tags).toEqual([
      'ghcr.io/rbe/ernaehrung:1.2.3',
      'ghcr.io/rbe/ernaehrung:1.2',
      'ghcr.io/rbe/ernaehrung:1',
      'ghcr.io/rbe/ernaehrung:latest',
    ])
  })

  it('does not publish pull requests', () => {
    const result = resolveImageTags({
      imageName: 'ghcr.io/rbe/ernaehrung',
      ref: 'refs/pull/9/merge',
      refName: '9/merge',
      sha,
      version: '1.0.0',
    })
    expect(result.publish).toBe(false)
    expect(result.tags).toEqual([])
    expect(formatGithubOutput(result)).toContain('publish=false')
    expect(formatGithubOutput(result)).toContain('tags=\n')
  })

  it('reads NODE_VERSION from the Containerfile', () => {
    expect(containerfileNodeVersion('ARG NODE_VERSION=24\nFROM node:${NODE_VERSION}-bookworm-slim\n')).toBe('24')
    expect(() => containerfileNodeVersion('FROM node:24\n')).toThrow(/NODE_VERSION/)
  })
})
