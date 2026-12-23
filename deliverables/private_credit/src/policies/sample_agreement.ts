/** Pure synthetic AgreementFacts fixtures for read-only policy previews of agreement release. @module */
import type { AgreementFacts } from '#policies/agreement_release'

export function sampleAgreementFacts(sample: string): AgreementFacts | undefined {
  const murabaha = sample === 'murabaha_profit' || sample === 'murabaha_interest'
  if (!murabaha && sample !== 'complete' && sample !== 'open' && sample !== 'missing') return undefined
  const revision = { agreement: 'example', document_revision: '1' }
  const margin = { agreement: revision.agreement, subject: 'price', field: 'margin_bps', value: '310' }
  return {
    agreement: { id: revision.agreement, document_revision: revision.document_revision },
    parties: [
      { agreement: revision.agreement, party: 'beneficiary', role: 'beneficiary' },
      { agreement: revision.agreement, party: 'financier', role: 'financier' },
    ],
    evidence: sample === 'missing'
      ? []
      : [{ ...revision, ...margin, id: 'source', quote: margin.value, page: 1, start_offset: 0, end_offset: 3 }],
    reviews: [
      { ...margin, evidence: 'source', state: 'closed', decision: 'accept', decided_value: margin.value, reviewer: 'example', reason: 'verified' },
      ...(sample === 'open' ? [{ agreement: revision.agreement, field: 'benchmark', state: 'open' }] : []),
    ],
    changedMargins: [],
    facilities: murabaha ? [{ id: 'equipment', agreement: revision.agreement, financing_form: 'murabaha' }] : [],
    pricing: [{
      id: 'price',
      agreement: revision.agreement,
      rate_type: sample === 'murabaha_profit' ? 'profit_rate' : 'interest',
      benchmark: murabaha ? 'SAIBOR' : 'SOFR',
      margin_bps: margin.value,
    }],
  }
}
