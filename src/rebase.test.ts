// id: ADR-2026-12-29-fvt
import { describe, expect, it } from 'vitest'
import { blankDay, blankMeal } from './model'
import { rebased } from './rebase'

describe('an open form when the stored record changes', () => {
  it('keeps what the user typed and takes the other fields of the assistant', () => {
    const base = blankDay('2026-12-29')
    const form = { ...base, notiz: 'getippt' }
    const next = { ...base, stress: '1', geaendert: 'x' } as typeof base
    expect(rebased(form, base, next)).toEqual({ ...next, notiz: 'getippt' })
  })

  it('treats each symptom as its own field', () => {
    const base = blankMeal()
    const form = { ...base, sym: { ...base.sym, winde: 2 } } as typeof base
    const next = { ...base, marker: ['zwiebel'], sym: { ...base.sym, voelle: 1 } } as typeof base
    expect(rebased(form, base, next)).toEqual({ ...next, sym: { ...base.sym, winde: 2, voelle: 1 } })
  })

  it('keeps the value of the user when both changed one field', () => {
    const base = blankDay('2026-12-29')
    expect(rebased({ ...base, notiz: 'a' }, base, { ...base, notiz: 'b' }).notiz).toBe('a')
  })
})
