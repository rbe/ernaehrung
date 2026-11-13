import { describe, expect, it } from 'vitest'
import {
  nextLink,
  ownerTypeFromRepository,
  packageCoordinates,
  planDeletion,
  prunePublishedVersions,
  publishedRelease,
  versionsUrl,
  waitForPublishedVersion,
} from './prune-container-versions.mjs'

function version(id, createdAt, tags) {
  return { id, created_at: createdAt, metadata: { container: { tags } } }
}

const pushed = { outcome: 'pushed', version: '1.0.0-4' }

describe('published release', () => {
  it('requires a successful push and a version-run tag', () => {
    expect(publishedRelease(pushed)).toBe('1.0.0-4')
    expect(() => publishedRelease({ outcome: 'skipped', version: '1.0.0-4' })).toThrow(/refusing to delete/)
    expect(() => publishedRelease({ outcome: 'pushed', version: '1.0.0' })).toThrow(/was not recorded/)
    expect(() => publishedRelease({ outcome: 'pushed', version: 'latest' })).toThrow(/was not recorded/)
  })
})

describe('package version cleanup', () => {
  const versions = [
    version(1, '2020-01-01T00:00:00Z', ['1.0.0-1']),
    version(2, '2020-02-01T00:00:00Z', ['1.0.0-2']),
    version(3, '2020-03-01T00:00:00Z', ['1.0.0-3']),
    version(4, '2020-04-01T00:00:00Z', ['1.0.0-4', 'latest']),
  ]

  it('keeps the published version and exactly one former', () => {
    const plan = planDeletion(versions, '1.0.0-4')
    expect(plan.keep.map((item) => item.id)).toEqual([4, 3])
    expect(plan.former.id).toBe(3)
    expect(plan.delete.map((item) => item.id)).toEqual([1, 2])
  })

  it('deletes nothing when only one version exists', () => {
    const plan = planDeletion([versions[3]], '1.0.0-4')
    expect(plan.keep.map((item) => item.id)).toEqual([4])
    expect(plan.former).toBeNull()
    expect(plan.delete).toEqual([])
  })

  it('deletes nothing when the current version and one former are the only versions', () => {
    const plan = planDeletion([versions[2], versions[3]], '1.0.0-4')
    expect(plan.delete).toEqual([])
    expect(plan.keep.map((item) => item.id).sort()).toEqual([3, 4])
  })

  it('does not keep latest as a third version', () => {
    const plan = planDeletion(
      [
        version(1, '2020-01-01T00:00:00Z', ['latest']),
        version(2, '2020-02-01T00:00:00Z', ['1.0.0-2']),
        version(3, '2020-03-01T00:00:00Z', ['1.0.0-3', 'latest']),
      ],
      '1.0.0-3',
    )
    expect(plan.keep.map((item) => item.id)).toEqual([3, 2])
    expect(plan.delete.map((item) => item.id)).toEqual([1])
  })

  it('keeps only the newest copy of the published tag and one former', () => {
    const plan = planDeletion(
      [
        version(1, '2020-01-01T00:00:00Z', ['1.0.0-4']),
        version(2, '2020-02-01T00:00:00Z', ['1.0.0-2']),
        version(3, '2020-03-01T00:00:00Z', ['1.0.0-4', 'latest']),
      ],
      '1.0.0-4',
    )
    expect(plan.current.id).toBe(3)
    expect(plan.former.id).toBe(2)
    expect(plan.delete.map((item) => item.id)).toEqual([1])
  })

  it('breaks created_at ties by keeping the higher id as the former', () => {
    const plan = planDeletion(
      [
        version(1, '2020-01-01T00:00:00Z', ['1.0.0-1']),
        version(2, '2020-01-01T00:00:00Z', ['1.0.0-2']),
        version(3, '2020-02-01T00:00:00Z', ['1.0.0-3', 'latest']),
      ],
      '1.0.0-3',
    )
    expect(plan.former.id).toBe(2)
    expect(plan.delete.map((item) => item.id)).toEqual([1])
  })

  it('deletes nothing when the published tag is not listed', () => {
    expect(() => planDeletion(versions, '1.0.0-9')).toThrow(/1\.0\.0-9 not found; deleted nothing/)
  })
})

describe('prunePublishedVersions', () => {
  it('does not list or delete when the push did not succeed', async () => {
    const deleted = []
    await expect(
      prunePublishedVersions({
        record: { outcome: 'failure', version: '1.0.0-4' },
        listVersions: async () => {
          throw new Error('should not list')
        },
        deleteVersion: async (version) => deleted.push(version.id),
      }),
    ).rejects.toThrow(/refusing to delete/)
    expect(deleted).toEqual([])
  })

  it('does not delete when the published tag never appears', async () => {
    const deleted = []
    await expect(
      prunePublishedVersions({
        record: pushed,
        listVersions: async () => [version(1, '2020-01-01T00:00:00Z', ['1.0.0-1'])],
        deleteVersion: async (item) => deleted.push(item.id),
        attempts: 2,
        sleep: async () => {},
      }),
    ).rejects.toThrow(/deleted nothing/)
    expect(deleted).toEqual([])
  })

  it('waits until the published tag is listed, then deletes only older versions', async () => {
    const seen = []
    let calls = 0
    const deleted = []
    const result = await prunePublishedVersions({
      record: pushed,
      listVersions: async () => {
        calls += 1
        if (calls < 3) return [version(1, '2020-01-01T00:00:00Z', ['1.0.0-1'])]
        return [
          version(1, '2020-01-01T00:00:00Z', ['1.0.0-1']),
          version(2, '2020-02-01T00:00:00Z', ['1.0.0-2']),
          version(4, '2020-04-01T00:00:00Z', ['1.0.0-4', 'latest']),
        ]
      },
      deleteVersion: async (item) => deleted.push(item.id),
      attempts: 4,
      sleep: async (attempt) => seen.push(attempt),
    })
    expect(calls).toBe(3)
    expect(seen).toEqual([1, 2])
    expect(result.keep.map((item) => item.id)).toEqual([4, 2])
    expect(deleted).toEqual([1])
  })

  it('returns as soon as the published tag is present', async () => {
    let calls = 0
    const versions = await waitForPublishedVersion(
      async () => {
        calls += 1
        return [version(4, '2020-04-01T00:00:00Z', ['1.0.0-4'])]
      },
      '1.0.0-4',
      { attempts: 3, sleep: async () => { throw new Error('should not wait') } },
    )
    expect(calls).toBe(1)
    expect(versions).toHaveLength(1)
  })
})

describe('package API', () => {
  it('builds the user or org versions URL for this image', () => {
    expect(packageCoordinates('ghcr.io/rbe/ernaehrung', 'rbe/ernaehrung')).toEqual({
      owner: 'rbe',
      packageName: 'ernaehrung',
    })
    expect(versionsUrl({
      api: 'https://api.github.com/',
      ownerType: 'users',
      owner: 'rbe',
      packageName: 'ernaehrung',
    })).toBe('https://api.github.com/users/rbe/packages/container/ernaehrung/versions')
    expect(ownerTypeFromRepository({ owner: { type: 'User' } })).toBe('users')
    expect(ownerTypeFromRepository({ owner: { type: 'Organization' } })).toBe('orgs')
  })

  it('refuses an image that is not this repository package', () => {
    expect(() => packageCoordinates('docker.io/rbe/ernaehrung', 'rbe/ernaehrung')).toThrow(/ghcr.io/)
    expect(() => packageCoordinates('ghcr.io/other/ernaehrung', 'rbe/ernaehrung')).toThrow(/does not match/)
  })

  it('reads the next page link', () => {
    expect(nextLink('<https://api.github.com/versions?page=2>; rel="next", <https://api.github.com/versions?page=3>; rel="last"')).toBe(
      'https://api.github.com/versions?page=2',
    )
    expect(nextLink('')).toBe('')
  })
})
