const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The form after the stored record changed from `base` to `next`: a field that the user changed stays,
 * and every other field takes the new stored value (docs/adr/ADR-2026-12-29-fvt.md).
 */
export function rebased<T extends object>(form: T, base: T, next: T): T {
  const [typed, before, stored] = [form, base, next] as unknown as Record<string, unknown>[]
  const merged = Object.keys({ ...stored, ...typed }).map((key) => {
    const [mine, old, theirs] = [typed[key], before[key], stored[key]]
    if (isRecord(mine) && isRecord(old) && isRecord(theirs)) return [key, rebased(mine, old, theirs)]
    return [key, same(mine, old) ? theirs : mine]
  })
  return Object.fromEntries(merged) as T
}
