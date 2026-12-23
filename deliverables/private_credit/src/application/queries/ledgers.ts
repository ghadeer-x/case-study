/**
 * Hydration adapter from the host's partial, grant-filtered `ObjectView` into complete, typed domain inputs.
 * An absent or unreadable fact is incomplete data, never zero—returned explicitly as a refused `Result`.
 * @module
 */
import type { ObjectView, SuiteRecord } from '@a27/ontology-sdk/rules'
import { compareDecimals, type RecordId } from '@a27/ontology-sdk/values'
import type { AllocationRow, ContractRow, ExposureInput, Facility, ReceiptRow, SharesInput } from '#domain/calculations'
import { changeDays } from '#domain/contract'
import { changesOf, commitmentOn, maturityOn } from '#application/queries/changed_terms'
import { ledgerReads } from '#policies/servicing/ledger_reads'
import { recordExposure } from '#policies/exposure'

export type Hydrated<T> = Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; error: 'incomplete' }>
const incomplete: Hydrated<never> = { ok: false, error: 'incomplete' }
const ok = <T>(value: T): Hydrated<T> => ({ ok: true, value })

function required<T>(value: T): NonNullable<T> | undefined {
  return value == null || value === '' ? undefined : value
}

type AmountRow = { id: string; values: { amount?: string; currency?: string } }
function readMoney({ id, values }: AmountRow) {
  const amount = required(values.amount)
  const currency = required(values.currency)
  return amount && currency ? { id, amount, currency } : undefined
}

function readContractRow(row: SuiteRecord<'financing_servicing.financing_contract'>): ContractRow | undefined {
  const purchase_cost = required(row.values.purchase_cost)
  const currency = required(row.values.currency)
  const state = required(row.state)
  const value_date = required(row.values.value_date)
  const contract_facility = required(row.links.contract_facility)
  if (!purchase_cost || !currency || !state || !value_date || !contract_facility) return undefined
  return {
    id: row.id,
    contract_facility,
    state,
    purchase_cost,
    agreed_profit: row.values.agreed_profit ?? null,
    sale_price: row.values.sale_price ?? null,
    currency,
    value_date,
    maturity_date: row.values.maturity_date ?? null,
    origin_mode: row.values.origin_mode ?? null,
  }
}

function readReceiptRow(row: SuiteRecord<'financing_servicing.receipt'>): ReceiptRow | undefined {
  const base = readMoney(row)
  const state = required(row.state)
  const value_date = required(row.values.value_date)
  const financing_contract = required(row.links.financing_contract)
  if (!base || !state || !value_date || !financing_contract) return undefined
  return { ...base, state, value_date, financing_contract }
}

function readAllocationRow(row: SuiteRecord<'financing_servicing.allocation'>): AllocationRow | undefined {
  const receipt = required(row.links.receipt)
  const obligation = required(row.links.obligation)
  const currency = required(row.values.currency)
  const purchase_cost_amount = required(row.values.purchase_cost_amount)
  const profit_amount = required(row.values.profit_amount)
  if (!receipt || !obligation || !currency || !purchase_cost_amount || !profit_amount) return undefined
  return {
    id: row.id,
    receipt,
    obligation,
    currency,
    purchase_cost_amount,
    profit_amount,
    fee_amount: row.values.fee_amount ?? null,
  }
}

function capacity(view: ObjectView, facility: SuiteRecord<'facilities.facility'>, start: string | undefined, asOf?: string): string | undefined {
  const original = required(facility.values.commitment_amount)
  if (!original) return
  if (!start) return original
  const agreed = commitmentOn(view, facility, start)
  if (!agreed.ok) return ''
  for (const day of changeDays(changesOf(view, 'commitment', facility.id), start)) {
    if (asOf !== undefined && day > asOf) break
    const term = commitmentOn(view, facility, day)
    if (!term.ok || compareDecimals(term.value, agreed.value) < 0) return ''
  }
  return agreed.value
}

type HydratedAllocation = {
  record: SuiteRecord<'facilities.facility'>
  facility: RecordId<'facilities.facility'>
  currency: string
  capacity: string
  commitments: SharesInput['commitments']
  capacityFrom(day: string): string | undefined
}

function hydrateAllocations(view: ObjectView, asOf?: string): Hydrated<HydratedAllocation[]> {
  const commitments: (SharesInput['commitments'][number])[] = []
  for (const row of view.all('lender_commitments.lender_commitment')) {
    const base = readMoney(row)
    const effective_date = required(row.values.effective_date)
    const commitment_facility = required(row.links.commitment_facility)
    const lender = required(view.one('facilities.agreement_party', row.links.commitment_lender)?.links.party)
    if (!base || !effective_date || !commitment_facility || !lender) return incomplete
    commitments.push({ ...base, effective_date, commitment_facility, lender })
  }
  const lines: HydratedAllocation[] = []
  for (const record of view.all('facilities.facility')) {
    const currency = required(record.values.currency)
    const own = commitments.filter(row => row.commitment_facility === record.id)
    const cap = capacity(view, record, own[0]?.effective_date, asOf)
    if (!currency || cap === undefined) return incomplete
    lines.push({
      record, facility: record.id, currency, commitments: own, capacity: cap,
      capacityFrom: day => capacity(view, record, day),
    })
  }
  return ok(lines)
}

export type TransferLedger = HydratedAllocation & {
  transfers: SharesInput['transfers']
}

/** Hydrate complete allocations and transfer history for every visible facility. */
export function hydrateTransferLedgers(view: ObjectView, asOf?: string): Hydrated<TransferLedger[]> {
  const base = hydrateAllocations(view, asOf)
  if (!base.ok) return base
  const transfers: SharesInput['transfers'][number][] = []
  for (const row of view.all('lender_commitments.commitment_transfer')) {
    const money = readMoney(row)
    const effective_date = required(row.values.effective_date)
    const source_commitment = required(row.links.source_commitment)
    const target_commitment = required(row.links.target_commitment)
    if (!money || !effective_date || !source_commitment || !target_commitment) return incomplete
    transfers.push({ ...money, effective_date, source_commitment, target_commitment })
  }
  return ok(base.value.map(line => {
    const ids = new Set(line.commitments.map(row => row.id))
    return { ...line, transfers: transfers.filter(row => ids.has(row.source_commitment) || ids.has(row.target_commitment)) }
  }))
}

type HydratedServicingLine = {
  record: SuiteRecord<'facilities.facility'>
  ledger(): Hydrated<Omit<Facility, 'borrower'>>
}

function hydrateServicing(view: ObjectView, asOf?: string): Hydrated<HydratedServicingLine[]> {
  const base = hydrateAllocations(view, asOf)
  if (!base.ok) return base
  const contracts: ContractRow[] = []
  for (const row of view.all('financing_servicing.financing_contract')) {
    const parsed = readContractRow(row)
    if (!parsed) return incomplete
    contracts.push(parsed)
  }
  const receipts: ReceiptRow[] = []
  for (const row of view.all('financing_servicing.receipt')) {
    const parsed = readReceiptRow(row)
    if (!parsed) return incomplete
    receipts.push(parsed)
  }
  const allocations: AllocationRow[] = []
  for (const row of view.all('financing_servicing.allocation')) {
    const parsed = readAllocationRow(row)
    if (!parsed) return incomplete
    allocations.push(parsed)
  }
  return ok(base.value.map(({ record, capacityFrom: _, ...allocation }) => ({
    record,
    ledger(): Hydrated<Omit<Facility, 'borrower'>> {
      const structure = record.values.draw_structure
      if (structure === undefined) return incomplete
      const ownContracts = contracts.filter(c => c.contract_facility === record.id)
      const contractIds = new Set(ownContracts.map(c => c.id))
      const ownReceipts = receipts.filter(r => contractIds.has(r.financing_contract))
      const receiptIds = new Set(ownReceipts.map(r => r.id))
      const ownAllocations = allocations.filter(a => receiptIds.has(a.receipt))
      return ok({
        ...allocation,
        revolving: structure === 'revolving',
        contracts: ownContracts,
        receipts: ownReceipts,
        allocations: ownAllocations,
      })
    },
  })))
}

/** Hydrate the complete authorized servicing ledger of one facility. */
export function hydrateFacilityLedger(view: ObjectView, facilityId: RecordId<'facilities.facility'>, asOf?: string): Hydrated<Omit<Facility, 'borrower'>> {
  if (!(Object.keys(ledgerReads) as (keyof typeof ledgerReads)[]).every(object => view.complete(object))) return incomplete
  const lines = hydrateServicing(view, asOf)
  if (!lines.ok) return lines
  const found = lines.value.find(line => line.record.id === facilityId)
  return found ? found.ledger() : incomplete
}

/** Hydrate the complete borrower or obligor-group limit and all matching facility ledgers for an exposure calculation. */
export function hydrateExposureInput(
  view: ObjectView,
  borrowerLimitId: RecordId<'credit_risk.borrower_limit'> | null | undefined,
  asOf: string | undefined,
): Hydrated<{ input: ExposureInput; borrowerName: string }> | Readonly<{ ok: false; error: 'incomplete_limit' }> {
  if (!view.covers(recordExposure.reads)) return incomplete
  const limit = view.one('credit_risk.borrower_limit', borrowerLimitId)
  const as_of = required(asOf)
  const incompleteLimit = { ok: false, error: 'incomplete_limit' } as const
  if (!limit || !as_of) return incomplete
  const { id, values, links } = limit
  const currency = required(values.currency)
  const limit_amount = required(values.limit_amount)
  const effective_date = required(values.effective_date)
  const singleBorrower = required(links.borrower)
  const obligorGroup = required(links.obligor_group)
  if (Boolean(singleBorrower) === Boolean(obligorGroup)) return incompleteLimit

  let targetSubject: string
  let borrowerName: string | undefined
  const targetBorrowers = new Set<string>()
  if (singleBorrower) {
    targetSubject = singleBorrower
    borrowerName = required(view.title(singleBorrower))
    targetBorrowers.add(singleBorrower)
  } else {
    targetSubject = obligorGroup!
    const group = view.one('credit_risk.obligor_group', obligorGroup!)
    borrowerName = required(group?.values.group_name)
    for (const member of view.all('credit_risk.obligor_group_member')) {
      if (member.state !== 'active' || member.links.obligor_group !== obligorGroup) continue
      const org = required(member.links.organization)
      if (org) targetBorrowers.add(org)
    }
  }
  if (!currency || !limit_amount || !effective_date || !borrowerName || values.end_date === undefined) return incompleteLimit
  const borrowerLimit = { id, currency, limit_amount, effective_date, end_date: values.end_date, borrower: targetSubject }
  const lines = hydrateServicing(view, as_of)
  if (!lines.ok) return lines
  const parties = view.all('facilities.agreement_party').filter(row => row.state !== 'withdrawn')
  const beneficiariesOf = (agreement: string) => {
    const beneficiaries = new Set<string>()
    for (const row of parties) {
      if (row.links.agreement !== agreement && row.links.agreement != null) continue
      const party = required(row.links.party)
      const role = required(row.values.role)
      if (row.links.agreement == null || !party || !role) return
      if (role === 'beneficiary') beneficiaries.add(party)
    }
    return beneficiaries
  }
  const facilities: Facility[] = []
  for (const { record, ledger } of lines.value) {
    const agreement = required(record.links.agreement)
    const beneficiaries = agreement ? beneficiariesOf(agreement) : undefined
    if (!beneficiaries?.size) return incomplete
    const matchesTarget = [...beneficiaries].some(party => targetBorrowers.has(party))
    if (matchesTarget && record.values.currency === borrowerLimit.currency) {
      const hydrated = ledger()
      if (!hydrated.ok) return hydrated
      facilities.push({ ...hydrated.value, borrower: targetSubject })
    }
  }
  return ok({ input: { as_of, borrowerLimit, facilities }, borrowerName })
}

/** Null when the agreement gives no maturity date. Undefined when nobody can say which date applies on the day. */
export function maturityFor(view: ObjectView, facility: SuiteRecord<'facilities.facility'>, day: string) {
  const term = maturityOn(view, facility, day)
  return term.ok ? term.value : term.error === 'not_stated' ? null : undefined
}

/** A blank end is open. An unreadable or ambiguous date cannot open it, so there is no period at all. */
export function fundingPeriod(view: ObjectView, facility: SuiteRecord<'facilities.facility'>, day: string) {
  const { utilisation_date } = facility.values
  const maturity_date = maturityFor(view, facility, day)
  if (utilisation_date === undefined || maturity_date === undefined) return
  return { utilisation_date: utilisation_date ?? undefined, maturity_date: maturity_date ?? undefined }
}

/** The state of the agreement a facility belongs to. Undefined when any link is missing. */
export function agreementState(view: ObjectView, facility: SuiteRecord<'facilities.facility'> | undefined) {
  return view.one('facilities.agreement', facility?.links.agreement)?.state ?? undefined
}
