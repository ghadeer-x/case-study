/** Comparison only. Keep original captions, user input and identifiers intact. @module */
export function searchText(text: string): string {
  // Optional Arabic vowels, shadda, sukun, superscript alef and tatweel do not affect a match.
  return text.trim().normalize('NFC').replace(/[\u0640\u064B-\u0652\u0670]/gu, '').toLowerCase()
}
