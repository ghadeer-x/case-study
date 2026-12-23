/**
 * Match a party's name as a document writes it to the records that may mean it.
 *
 * Rules:
 * - Names are compared after folding what does not tell parties apart: case, punctuation and spacing, Arabic
 *   letter variants and marks, and legal forms such as "LLC", "Ltd" or "ذ.م.م".
 * - One record with the same folded name is the match. Several such records, or records whose name holds the
 *   other's every word, are close: the person chooses. No record means the party is new.
 * - The match is a suggestion. A person confirms it, and the Suite checks what they choose.
 * @module
 */

/** Words that name a legal form or join a name, not the party itself. */
const FORMS = new Set([
  'llc', 'ltd', 'limited', 'company', 'co', 'inc', 'incorporated', 'corp', 'corporation', 'plc', 'pjsc', 'cjsc', 'jsc',
  'the', 'and', 'of',
  'شركه', 'ذمم', 'شذمم', 'شمع', 'شمخ', 'مساهمه', 'مقفله', 'محدوده', 'المحدوده', 'ذات', 'المسووليه', 'و',
])

/** The words that identify a party, folded. */
export function nameWords(name: string): readonly string[] {
  const folded = name.normalize('NFKC').toLocaleLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    // "ذ.م.م" and "L.L.C." are one word each.
    .replace(/(?<=\p{L})\.(?=\p{L})/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  return folded ? folded.split(' ').filter(word => !FORMS.has(word)) : []
}

/** Spacing does not tell parties apart: "Al-Waha" and "Alwaha" are one name. */
const keyOf = (words: readonly string[]) => words.join('')

export type PartyMatch =
  | Readonly<{ kind: 'match'; id: string }>
  | Readonly<{ kind: 'close'; ids: readonly string[] }>
  | Readonly<{ kind: 'new' }>

export function matchParty(name: string, records: readonly Readonly<{ id: string; name: string }>[]): PartyMatch {
  const wanted = nameWords(name)
  if (!wanted.length) return { kind: 'new' }
  const key = keyOf(wanted)
  const same = records.filter(record => keyOf(nameWords(record.name)) === key)
  if (same.length === 1) return { kind: 'match', id: same[0].id }
  if (same.length) return { kind: 'close', ids: same.map(record => record.id) }
  const within = (inner: readonly string[], outer: readonly string[]) => inner.length > 0 && inner.every(word => outer.includes(word))
  const close = records.filter(record => {
    const words = nameWords(record.name)
    return within(words, wanted) || within(wanted, words)
  })
  return close.length ? { kind: 'close', ids: close.map(record => record.id) } : { kind: 'new' }
}

/** Two names a document gives mean one new party when they fold to the same name. */
export const sameParty = (a: string, b: string) => {
  const first = keyOf(nameWords(a))
  return first !== '' && first === keyOf(nameWords(b))
}

/** The key of the record a save creates for a new party, the same for every name that folds alike. */
export const partyKey = (name: string) => 'party.' + nameWords(name).join(' ')
