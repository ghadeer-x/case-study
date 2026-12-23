/** Delimit interpolations in plain text where a <bdi> element cannot be used. @module */
export function isolate(value: string | number, direction: 'ltr' | 'rtl' | 'auto' = 'auto'): string {
  const start = direction === 'ltr' ? '\u2066' : direction === 'rtl' ? '\u2067' : '\u2068'
  return start + value + '\u2069'
}
