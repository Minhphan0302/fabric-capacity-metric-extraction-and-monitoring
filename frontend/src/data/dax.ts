/** DAX blank is null. Blank equals zero in comparisons, but not in DIVIDE. */

export function divide(numerator: number | null, denominator: number | null): number | null {
  if (numerator == null || denominator == null || denominator === 0) return null
  return numerator / denominator
}

export function daxSubtract(left: number | null, right: number | null): number | null {
  if (left == null && right == null) return null
  return (left ?? 0) - (right ?? 0)
}

export function isBlankOrZero(value: number | null): boolean {
  return (value ?? 0) === 0
}

export function selectedValue<T>(values: Iterable<T>): T | null {
  let found: T | undefined
  const seen = new Set<T>()
  for (const value of values) {
    if (seen.has(value)) continue
    seen.add(value)
    if (seen.size > 1) return null
    found = value
  }
  return found ?? null
}

export function concatenate(values: readonly string[], separator = ', '): string | null {
  return values.length === 0 ? null : values.join(separator)
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function formatIsoDate(isoDate: string, pattern: 'MM/dd/yyyy' | 'dd/MM/yyyy'): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-')
  return pattern === 'MM/dd/yyyy' ? `${month}/${day}/${year}` : `${day}/${month}/${year}`
}

export function formatPercent(value: number, decimals: number): string {
  return `${(value * 100).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`
}

export function signedChange(value: number | null, decimals: number, zeroLabel: string): string | null {
  if (value == null) return null
  if (value > 0) return `▲${formatPercent(value, decimals)}`
  if (value < 0) return `▼${formatPercent(Math.abs(value), decimals)}`
  return zeroLabel
}
