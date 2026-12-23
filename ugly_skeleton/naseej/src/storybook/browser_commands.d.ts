/** The browser command that the host app's Vitest config gives the stories (see app/vitest.config.ts). @module */
import 'vitest/browser'

declare module 'vitest/browser' {
  interface BrowserCommands {
    setReducedMotion(reducedMotion: 'reduce' | null): Promise<void>
  }
}
