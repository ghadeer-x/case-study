/** Which funded financing contracts still have an amount left to repay. @module */
import type { ObjectView } from '@a27/ontology-sdk/rules'
import { servicingPosition } from '#domain/calculations'
import { hydrateFacilityLedger } from '#application/queries/ledgers'

/** Funded financing contracts with remaining contractual amount not yet covered by pending receipts. */
export function repayableContracts(view: ObjectView): Map<string, string> {
  const checked = new Set<string>()
  const eligible = new Map<string, string>()
  for (const contract of view.all('financing_servicing.financing_contract')) {
    if (checked.has(contract.id) || contract.state !== 'funded') continue
    const facilityId = contract.links.contract_facility
    if (!facilityId) continue
    const line = hydrateFacilityLedger(view, facilityId)
    if (!line.ok) continue
    const entry = line.value.contracts.find(row => row.id === contract.id)
    if (!entry) continue
    for (const item of line.value.contracts) checked.add(item.id)
    const position = servicingPosition(line.value, entry.value_date)
    if (position.ok) for (const key of position.value.repayable) eligible.set(key, view.title(key)!)
  }
  return eligible
}
