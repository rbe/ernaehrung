import { describe, expect, it } from 'vitest'
import { imageVersion, releaseLabel, renderNotes } from './release-notes.mjs'

describe('release notes', () => {
  it('keeps a version tag as the release name', () => {
    expect(releaseLabel('v1.2.3')).toBe('v1.2.3')
    expect(imageVersion('v1.2.3')).toBe('1.2.3')
    const notes = renderNotes({
      tgz: 'ernaehrung-1.2.3.tgz',
      repo: 'rbe/ernaehrung',
      refName: 'v1.2.3',
    })
    expect(notes).toContain('# v1.2.3')
    expect(notes).toContain('ghcr.io/rbe/ernaehrung:1.2.3')
    expect(notes).toContain('releases/download/v1.2.3/ernaehrung-1.2.3.tgz')
  })

  it('publishes the default branch as edge', () => {
    expect(releaseLabel('master', 'master')).toBe('edge')
    expect(releaseLabel('main', 'main')).toBe('edge')
    expect(releaseLabel('main', 'master')).toBe('branch-main')
    const notes = renderNotes({
      tgz: 'ernaehrung-1.0.0.tgz',
      repo: 'rbe/ernaehrung',
      refName: 'master',
      defaultBranch: 'master',
    })
    expect(notes).toContain('# edge')
    expect(notes).toContain('ghcr.io/rbe/ernaehrung:edge')
    expect(notes).toContain('releases/download/edge/ernaehrung-1.0.0.tgz')
  })

  it('names a manual feature-branch release', () => {
    expect(releaseLabel('feature/pipeline', 'master')).toBe('branch-feature-pipeline')
    expect(releaseLabel('vite-bump', 'master')).toBe('branch-vite-bump')
    expect(imageVersion(releaseLabel('vite-bump', 'master'))).toBe('branch-vite-bump')
  })
})
