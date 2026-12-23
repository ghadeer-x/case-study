/** A facility name, code, date or standalone amount is insufficient evidence of a repayment narrative. */
export function describesRepayment(text: string, name: string) {
  const value = text.trim()
  return value.toLowerCase() !== name.trim().toLowerCase() &&
    /(?:^|\s)\p{L}[\p{L}\p{M}]*\s+\p{L}[\p{L}\p{M}]*/u.test(value)
}
