/**
 * @module
 * Compares wording by its words, so line breaks, punctuation and number formats do not decide a score.
 *
 * Rules:
 * - Only presentation is ignored: case, spacing, punctuation, "3.50" against "3.5" and "twelve" against "12".
 * - A different word is a different answer.
 */

const SPELLED: Readonly<Record<string, string>> = { twelve: "12", months: "month" };

/** The words of a text in order, with numbers in one form. */
export function wordsOf(text: string): string[] {
  const words = text.normalize("NFKC").toLowerCase().replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)?|\p{L}+/gu) ?? [];
  return words.map((word) => (/^\d/.test(word) ? String(Number(word)) : (SPELLED[word] ?? word)));
}

/** Whether the words of `phrase` appear together, in order, in `text`. */
export function mentions(text: string, phrase: string): boolean {
  const words = wordsOf(phrase);
  return words.length > 0 && ` ${wordsOf(text).join(" ")} `.includes(` ${words.join(" ")} `);
}

const FILLER = /^(?:(?:the )?laws? of )?(?:the )?| basis$/g;

/** Equal wording. "The laws of the Kingdom of Saudi Arabia" and "Kingdom of Saudi Arabia" name the same law. */
export function sameWording(left: string, right: string): boolean {
  const [a, b] = [left, right].map((text) => wordsOf(text).join(" ").replace(FILLER, ""));
  return a === b;
}
