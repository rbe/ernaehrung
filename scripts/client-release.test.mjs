// id: ADR-0007
import { describe, expect, it } from 'vitest'
import { clientReleaseTag } from './client-release.mjs'

describe('client release tag', () => {
  it('uses client-v plus the package version', () => {
    expect(clientReleaseTag({ eventName: 'workflow_dispatch', refName: 'feature/http', version: '1.0.0' })).toBe(
      'client-v1.0.0',
    )
  })

  it('rejects a tag that is not the client version', () => {
    expect(() => clientReleaseTag({ eventName: 'push', refName: 'client-v9.9.9', version: '1.0.0' })).toThrow(
      /does not match/,
    )
    expect(() => clientReleaseTag({ eventName: 'push', refName: 'v1.0.0', version: '1.0.0' })).toThrow(/does not match/)
    expect(clientReleaseTag({ eventName: 'push', refName: 'client-v1.2.3', version: '1.2.3' })).toBe('client-v1.2.3')
  })
})
