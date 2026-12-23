/** Naseej reads the locale its host app chooses, so both share one source. @module */
import { defineCustomClientStrategy, type Locale } from './paraglide/runtime.js'

/** Read Naseej text and directions from the host's locale. Call it once when the app starts. */
export function bindLocale(getLocale: () => string | undefined) {
  defineCustomClientStrategy('custom-host', { getLocale: () => getLocale() as Locale | undefined, setLocale() {} })
}
