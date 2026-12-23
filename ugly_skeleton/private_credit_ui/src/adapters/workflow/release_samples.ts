/** Localized workflow preview samples built on Private Credit's headless sampleAgreementFacts. @module */
import { releaseAgreement, sampleAgreementFacts, unmet } from '@a27/private-credit'
import type { PolicySampleContributor } from '@a27/workbench-sdk'
import * as m from '../../paraglide/messages.js'

export const agreementReleaseSamples: PolicySampleContributor = {
  policyKey: releaseAgreement.key,
  describe(locale) {
    const options = { locale }
    return {
      label: m.private_credit__samples__sample({}, options),
      prompt: m.private_credit__samples__missingFacts({}, options),
      items: [
        { id: 'none', title: m.private_credit__samples__sampleNone({}, options) },
        { id: 'complete', title: m.private_credit__samples__sampleComplete({}, options) },
        { id: 'murabaha_profit', title: m.private_credit__samples__murabahaProfit({}, options) },
        { id: 'murabaha_interest', title: m.private_credit__samples__murabahaInterest({}, options) },
        { id: 'open', title: m.private_credit__samples__sampleOpen({}, options) },
        { id: 'missing', title: m.private_credit__samples__sampleMissing({}, options) },
      ],
      evaluate(sample: string) {
        const facts = sampleAgreementFacts(sample)
        if (facts) return unmet(releaseAgreement, facts)
      },
    }
  },
}
