/**
 * Murabaha asset transaction evidence: purchase, possession, and sale chronology.
 * Direct execution requires parent `financing_contract` to already be `approved` (fixing approval-before-trade).
 * External ingestion accepts historical trade evidence for an `ingested` contract while still enforcing chronology
 * and non-duplicate references.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { AssetTransaction } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'
import { demoMurabahaResolution } from '#policies/demo_shariah_committee'
import { hiddenTerms } from '#policies/hidden_terms'
import { decide } from '#policies/policy'
import { approvalRequiredBeforeTrade, documentedTrade, evidenceAvailable, recordAssetTransaction, tradeAlreadyUsed } from '#policies/servicing/murabaha'

type K = 'financing_servicing.asset_transaction'
const { actions } = suite.financing_servicing.asset_transaction
const invalid = { ok: false, error: 'invalid' } as const

class RecordAssetTransaction implements ActionCommand<K, 'record_asset_transaction'> {
  readonly action = actions.record_asset_transaction
  readonly policy = recordAssetTransaction

  execute({ proposed, scope: { view, others } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    if (!view.covers(this.policy.reads)) return refuse(hiddenTerms)
    const contract = view.one('financing_servicing.financing_contract', proposed.links.financing_contract)
    if (!contract) return invalid
    // Direct execution path: independent financing approval MUST precede trade execution!
    if (contract.state !== 'approved') return refuse(approvalRequiredBeforeTrade)
    const facility = view.one('facilities.facility', contract.links.contract_facility)
    if (facility?.values.financing_form !== 'murabaha') return invalid
    const agreement = view.one('facilities.agreement', facility.links.agreement)
    const resolutionCheck = decide(this.policy, {
      agreement: agreement?.state ?? undefined,
      murabaha: { resolution: agreement?.values.shariah_resolution, revision: agreement?.revision ?? null },
    })
    if (!resolutionCheck.ok) return resolutionCheck

    const tx = AssetTransaction.of({ ...proposed.values, ...proposed.links, id: proposed.id })
    if (!tx || !tx.hasValidSequence(contract.values.value_date)) {
      return refuse({ key: documentedTrade.key, label: documentedTrade.refusal })
    }
    const available = evidenceAvailable(
      tx,
      others(),
      id => view.one('financing_servicing.financing_contract', id)?.state ?? undefined,
      id => view.one('financing_servicing.financing_contract', id)?.links.contract_facility,
    )
    if (!available) return refuse(tradeAlreadyUsed)
    return {
      ok: true,
      value: {
        evidence: {
          resolution: demoMurabahaResolution.id,
          purchase_ref: tx.purchase_ref,
          possession_ref: tx.possession_ref,
          sale_ref: tx.sale_ref,
        },
      },
    }
  }
}

class IngestAssetTransaction implements ActionCommand<K, 'ingest_asset_transaction'> {
  readonly action = actions.ingest_asset_transaction

  execute({ proposed, scope: { view, others } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const contract = view.one('financing_servicing.financing_contract', proposed.links.financing_contract)
    if (!contract || contract.values.origin_mode !== 'ingested') {
      return refuse({
        key: 'ingested_contract_required',
        label: {
          en: 'Historical asset transactions can only be ingested for externally ingested contracts.',
          ar: 'لا يجوز إدراج معاملة أصل تاريخية إلا لعقد تمويل مُدرج خارجياً.',
        },
      })
    }
    const tx = AssetTransaction.of({ ...proposed.values, ...proposed.links, id: proposed.id })
    if (!tx || !tx.hasValidSequence()) {
      return refuse({ key: documentedTrade.key, label: documentedTrade.refusal })
    }
    const available = evidenceAvailable(
      tx,
      others(),
      id => view.one('financing_servicing.financing_contract', id)?.state ?? undefined,
      id => view.one('financing_servicing.financing_contract', id)?.links.contract_facility,
    )
    if (!available) return refuse(tradeAlreadyUsed)
    return { ok: true, value: {} }
  }
}

export const assetTransaction = {
  object: suite.financing_servicing.asset_transaction,
  read: ({ id, values, links }) => AssetTransaction.of({ ...values, ...links, id }),
  commands: {
    record_asset_transaction: new RecordAssetTransaction(),
    ingest_asset_transaction: new IngestAssetTransaction(),
  },
} satisfies ObjectBinding<K, AssetTransaction>
