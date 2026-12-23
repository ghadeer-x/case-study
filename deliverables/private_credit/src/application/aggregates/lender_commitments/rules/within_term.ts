/** Every commitment and transfer falls between the signature of the agreement and the maturity of the facility. @module */
import type { ObjectView, Proposed, Rule } from '@a27/ontology-sdk/rules'
import { validDay } from '@a27/ontology-sdk/values'
import { maturityFor, type TransferLedger } from '#application/queries/ledgers'

type Entry = Proposed<'lender_commitments.lender_commitment'> | Proposed<'lender_commitments.commitment_transfer'>

/** The entry with its date checked against the term, or nothing when it falls outside or cannot be read. */
export function dated(view: ObjectView, { record }: TransferLedger, { id, values }: Entry) {
  const { amount, currency, effective_date: day } = values
  const signed = view.one('facilities.agreement', record.links.agreement)?.values.agreement_date
  if (!amount || !currency || !day || !signed || !validDay(day) || !validDay(signed) || day < signed) return
  const maturity = maturityFor(view, record, day)
  if (maturity !== null && (maturity === undefined || !validDay(maturity) || day > maturity)) return
  return { id, amount, currency, effective_date: day }
}

export const withinTerm: Rule<Readonly<{ view: ObjectView; line: TransferLedger; entry: Entry }>> = {
  key: 'outside_term',
  words: {
    en: 'The date is before the agreement was signed or after the facility matures',
    ar: 'التاريخ يسبق توقيع الاتفاقية أو يلي استحقاق التسهيل',
  },
  holds: ({ view, line, entry }) => dated(view, line, entry) !== undefined,
}
