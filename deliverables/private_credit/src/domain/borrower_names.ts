/** Rank visible borrower names. A suggestion is never an identity decision. @module */
import { searchText } from '@a27/core/primitives'

const normalized = (value:string) => searchText(value).replace(/\s+/gu, ' ')

/** Allow a single omitted, additional, exchanged or mistyped letter in a longer word. */
function near(left: string, right: string) {
  if (left === right) return true
  if (left.length < 4 || Math.abs(left.length - right.length) > 1) return false
  let i = 0
  while (i < left.length && left[i] === right[i]) i++
  if (left.length > right.length) return left.slice(i + 1) === right.slice(i)
  if (left.length < right.length) return left.slice(i) === right.slice(i + 1)
  return left.slice(i + 1) === right.slice(i + 1) ||
    left[i] === right[i + 1] && left[i + 1] === right[i] && left.slice(i + 2) === right.slice(i + 2)
}

/** A full match precedes a substring, then suggestions with one edit in the phrase. */
export function borrowerRank(query: string, name: string) {
  const text = normalized(name)
  const phrase = normalized(query)
  if (!phrase) return
  if (text === phrase) return 0
  if (text.includes(phrase)) return 1
  const words = text.split(' ')
  const tokens = phrase.split(' ')
  for (let start = 0; start + tokens.length <= words.length; start++) {
    let edits = 0
    if (tokens.every((token, index) => {
      const word = words[start + index]
      if (token === word) return true
      return ++edits === 1 && near(token, word)
    })) return 2
  }
}
