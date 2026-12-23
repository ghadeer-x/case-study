/**
 * Indirect portfolio acquisition from a SAMA-regulated originator with mandatory regulatory evidence.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { PortfolioAcquisition } from '#domain/investments'
import { refuse } from '#domain/refusal'
import { amountAboveZero } from '#domain/rules/amount_above_zero'

type K = 'investments.portfolio_acquisition'
const { actions } = suite.investments.portfolio_acquisition

class RecordAcquisition implements ActionCommand<K, 'record_acquisition'> {
  readonly action = actions.record_acquisition
  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const port = view.one('investments.portfolio', proposed.links.portfolio)
    const originator = view.one('directory.organization', proposed.links.acquisition_originator)
    if (!port || !originator || !proposed.values.regulatory_evidence_ref?.trim()) {
      return refuse({
        key: 'indirect_acquisition_evidence_required',
        label: {
          en: 'Indirect portfolio acquisitions require a valid originator organization and regulatory_evidence_ref.',
          ar: 'يلزم في الاستحواذ غير المباشر على المحافظ تحديد جهة المنشأ وتوفير مرجع الإثبات التنظيمي.',
        },
      })
    }
    return { ok: true, value: {} }
  }
}

export const portfolioAcquisition = {
  object: suite.investments.portfolio_acquisition,
  read: ({ id, values, links }) => PortfolioAcquisition.of({ ...values, ...links, id }),
  rules: [amountAboveZero<PortfolioAcquisition>(record => record.consideration)],
  commands: {
    record_acquisition: new RecordAcquisition(),
  },
} satisfies ObjectBinding<K, PortfolioAcquisition>
