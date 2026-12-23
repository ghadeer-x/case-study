/** Synthetic inputs a Suite offers for previewing an action check. No live record, user or transaction is available. @module */

export type PolicySample = Readonly<{
  label: string
  prompt: string
  items: { id: string; title: string }[]
  evaluate(sample: string): readonly string[] | undefined
}>

/** A Suite's read-only evaluator for one policy, described in the reader's language. */
export type PolicySampleContributor = Readonly<{
  policyKey: string
  describe(locale: 'en' | 'ar'): PolicySample
}>
