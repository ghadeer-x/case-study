/** Compare stable, user-visible facts with reviewed scenario outcomes. @module */
import { verify, configure, getConfig } from '@approval-tests/approvals'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
// Node runs each test file in isolation. Other subjects share the approved folder.
configure({...getConfig(),errorOnStaleApprovedFiles:false,reporters:["nodediff"]})
export const Approval = {
  verify(url: string, key: string, outcome: unknown) {
    const file = fileURLToPath(url)
    const dir = join(dirname(file), 'approved')
    mkdirSync(dir,{recursive:true})
    verify(dir, basename(file,'.test.ts')+'.'+key, JSON.stringify(outcome,null,2), {
      reporters: ['nodediff'], errorOnStaleApprovedFiles: false, appendEOL: true
    })
  }
}

/** Both catalogs for a small Suite made up by a scenario, so it can be judged on its structure. */
export function catalogs(suite: string, words: Record<string, string>) {
  return ['en', 'ar'].map(locale => ({ path: suite + '/messages/' + locale + '.json', text: JSON.stringify(words) }))
}
