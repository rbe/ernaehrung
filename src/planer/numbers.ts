/** The whole number from 0 to max that the text holds, or undefined. */
export function wholeNumber(text: string, max: number): number | undefined {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return undefined
  const value = Number(trimmed)
  return value <= max ? value : undefined
}
