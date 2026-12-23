/**
 * Measure a beneficiary limit and financier shares from complete, authorized servicing observations.
 * The value date determines outstanding amounts even when a financing contract has since been repaid.
 * Rules:
 * - Every amount is read as Money in the facility's or limit's currency, so it has no more places than that currency,
 *   and sums stay in whole minor units of that one currency, so nothing rounds.
 * - Facility capacity reserves `purchase_cost` (funded principal). Contractual settlement and closure require the full
 *   `sale_price` (`purchase_cost + agreed_profit`) to be settled — never closing on purchase cost alone when profit is due.
 * @module
 */
import { isCurrencyCode, Money, validDay, type CurrencyCode } from '@a27/ontology-sdk/values'
import type { Result } from '@a27/core/primitives'

type MonetaryRow = Readonly<{ id: string; amount: string; currency: string }>
type Commitment = MonetaryRow & Readonly<{ commitment_facility: string; lender: string; effective_date: string }>
type Transfer = MonetaryRow & Readonly<{ source_commitment: string; target_commitment: string; effective_date: string }>

export type ContractRow = Readonly<{
  id: string
  contract_facility: string
  state: string
  purchase_cost: string
  agreed_profit?: string | null
  sale_price?: string | null
  currency: string
  value_date: string
  maturity_date?: string | null
  origin_mode?: string | null
}>

export type ReceiptRow = Readonly<{
  id: string
  financing_contract: string
  state: string
  amount: string
  currency: string
  value_date: string
}>

export type AllocationRow = Readonly<{
  id: string
  receipt: string
  obligation: string
  currency: string
  purchase_cost_amount: string
  profit_amount: string
  fee_amount?: string | null
}>

export type Allocation = Readonly<{
  facility: string
  currency: string
  capacity: string
  commitments: readonly Commitment[]
}>

export type Facility = Allocation & Readonly<{
  borrower: string
  /** Only a revolving facility can be drawn again after repayment. */
  revolving: boolean
  contracts: readonly ContractRow[]
  receipts: readonly ReceiptRow[]
  allocations?: readonly AllocationRow[]
}>

type BorrowerLimit = Readonly<{
  id: string
  borrower: string
  currency: string
  limit_amount: string
  effective_date: string
  end_date?: string | null
}>

export type ExposureInput = Readonly<{ as_of: string; borrowerLimit: BorrowerLimit; facilities: readonly Facility[] }>
export type ExposureSnapshot = Readonly<{
  as_of: string
  assessed_facilities: readonly string[]
  outstanding_amount: `${number}`
  headroom: `${number}`
  outcome: 'within_limit' | 'over_limit'
  provenance: Readonly<{
    version: 1
    borrowerLimit: BorrowerLimit
    facilities: readonly Facility[]
    positions: readonly Readonly<{ facility: string; amount: string }>[]
  }>
}>
export type SharesInput = Allocation & Readonly<{ as_of: string; transfers: readonly Transfer[] }>
export type EffectiveShares = Readonly<{
  as_of: string
  facility: string
  currency: string
  total_amount: string
  shares: readonly Readonly<{ lender: string; amount: string; percentage: string }>[]
}>

function refused(reason: string): Result<never> {
  return { ok: false, error: { code: reason } }
}

/** Whole minor units of an amount above zero in the currency, or undefined. */
function minorUnits(amount: string, currency: string) {
  const money = Money.of(amount, currency)
  return money?.isPositive() ? money.minor : undefined
}

/** Whole minor units of a non-negative amount in the currency, or undefined. */
function nonNegativeMinor(amount: string | null | undefined, currency: string): bigint | undefined {
  if (amount == null || amount === '') return 0n
  const money = Money.of(amount, currency)
  return money && !money.isNegative() ? money.minor : undefined
}

/** Minor units of a known currency written with exactly its places. */
function amountOf(minor: bigint, currency: string) {
  return Money.ofMinor(minor, currency as CurrencyCode).amount
}

/** A share in millionths of a percent, written with six places. Percentages are not money. */
function percent(value: bigint) {
  const digits = value.toString().padStart(7, '0')
  return digits.slice(0, -6) + '.' + digits.slice(-6)
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function identifier(value: string) {
  return typeof value === 'string' && value.length > 0 && value.trim() === value
}

function allocation(input: Allocation, allowPartial = false) {
  if (!identifier(input.facility) || !Array.isArray(input.commitments) || !input.commitments.length) {
    return refused('invalid_allocation')
  }
  if (!isCurrencyCode(input.currency)) return refused('currency_mismatch')
  const capacity = minorUnits(input.capacity, input.currency)
  if (!capacity) return refused('invalid_amount')
  const start = input.commitments[0]?.effective_date
  let total = 0n
  const balances = new Map<string, { lender: string; amount: bigint }>()
  for (const row of input.commitments) {
    if (!validDay(row?.effective_date)) return refused('invalid_date')
    if (row.currency !== input.currency) return refused('currency_mismatch')
    if (!identifier(row.id) || balances.has(row.id) || !identifier(row.lender) ||
        row.commitment_facility !== input.facility || row.effective_date !== start) return refused('invalid_allocation')
    const amount = minorUnits(row.amount, input.currency)
    if (!amount) return refused('invalid_amount')
    total += amount
    balances.set(row.id, { lender: row.lender, amount })
  }
  if (total > capacity) return refused('over_capacity')
  if (!allowPartial && total < capacity) return refused('invalid_allocation')
  return { ok: true, value: { capacity, balances, start, total } } as const
}

/** Only a creation batch can hold a partially issued facility. Amounts above the committed amount are `over`. */
export function allocationStatus(input: Allocation) {
  const result = allocation(input, true)
  if (!result.ok) return result.error.code === 'over_capacity' ? 'over' : 'invalid'
  return result.value.total === result.value.capacity ? 'balanced' : 'partial'
}

/**
 * Apply dated transfers per commitment before combining each financier's holdings.
 * Amount divided by total_amount is the exact share. Percentages round half up to six places.
 */
export function effectiveShares(input: SharesInput): Result<EffectiveShares> {
  if (!validDay(input?.as_of)) return refused('invalid_date')
  const original = allocation(input)
  if (!original.ok) return original
  const { capacity, balances, start } = original.value
  const { facility, currency, as_of } = input
  if (as_of < start) return refused('inactive_facility')
  if (!Array.isArray(input.transfers)) return refused('invalid_transfer')
  if (input.transfers.some(row => !validDay(row?.effective_date))) return refused('invalid_date')
  const seen = new Set<string>()
  // A financier can only spend the opening balance. Inflows settle at the end of the day.
  // This gives every same-day posting order the same result, including backdated inserts.
  const incoming = new Map<string, bigint>()
  let day = ''
  const transfers = [...input.transfers].sort((a, b) => compare(a.effective_date, b.effective_date))
  for (const transfer of transfers) {
    if (transfer.effective_date > as_of) break
    if (!identifier(transfer.id) || seen.has(transfer.id) || transfer.effective_date < start) {
      return refused('invalid_transfer')
    }
    seen.add(transfer.id)
    if (transfer.currency !== currency) return refused('currency_mismatch')
    const amount = minorUnits(transfer.amount, currency)
    if (!amount) return refused('invalid_amount')
    const source = balances.get(transfer.source_commitment)
    const target = balances.get(transfer.target_commitment)
    if (!source || !target || source.lender === target.lender) return refused('invalid_transfer')
    if (day !== transfer.effective_date) {
      day = transfer.effective_date
      incoming.clear()
    }
    if (amount > source.amount - (incoming.get(transfer.source_commitment) ?? 0n)) return refused('insufficient_commitment')
    incoming.set(transfer.target_commitment, (incoming.get(transfer.target_commitment) ?? 0n) + amount)
    source.amount -= amount
    target.amount += amount
  }
  const lenders = new Map<string, bigint>()
  for (const { lender, amount } of balances.values()) lenders.set(lender, (lenders.get(lender) ?? 0n) + amount)
  const shares = [...lenders].sort(([a], [b]) => compare(a, b)).map(([lender, amount]) => {
    const percentage = (amount * 100_000_000n + capacity / 2n) / capacity
    return { lender, amount: amountOf(amount, currency), percentage: percent(percentage) }
  })
  return { ok: true, value: immutable({ facility, currency, as_of, total_amount: amountOf(capacity, currency), shares }) }
}

const contractStates = new Set(['requested', 'approved', 'funded', 'repaid', 'rejected', 'cancelled'])

export type ContractBalance = Readonly<{
  /** Outstanding contractual amount (purchase cost + agreed profit - settled receipts through as_of). */
  amount: `${number}`
  /** Outstanding purchase cost / principal through as_of. */
  purchase_cost_outstanding: `${number}`
  /** Settled receipt IDs applied through as_of. */
  settlements: readonly string[]
}>

/**
 * Validate the whole ledger for closure, counting only amounts effective on the reporting day.
 * - Capacity reservations use `purchase_cost`.
 * - Contractual settlement and closure use `sale_price = purchase_cost + agreed_profit`.
 * - Reversed receipts have zero effect on submitted or settled totals.
 */
export function servicingPosition(facility: Omit<Facility, 'borrower'>, as_of: string):
  Result<{
    principal: bigint
    contractual: bigint
    available: bigint
    repayable: Set<string>
    balance(id: string): ContractBalance | undefined
  }> {
  if (!validDay(as_of)) return refused('invalid_date')
  if (typeof facility.revolving !== 'boolean') return refused('invalid_facility')
  if (!Array.isArray(facility.contracts) || !Array.isArray(facility.receipts)) return refused('invalid_servicing')
  // A verified empty ledger has no exposure before its first allocation.
  if (Array.isArray(facility.commitments) && !facility.commitments.length &&
      !facility.contracts.length && !facility.receipts.length) {
    return minorUnits(facility.capacity, facility.currency)
      ? { ok: true, value: { principal: 0n, contractual: 0n, available: 0n, repayable: new Set<string>(), balance: () => undefined } }
      : refused('invalid_amount')
  }
  const original = allocation(facility)
  if (!original.ok) return original
  const { capacity, start } = original.value
  const contracts = new Map<string, {
    day: string
    state: string
    purchaseCost: bigint
    agreedProfit: bigint
    salePrice: bigint
    submitted: bigint
    settled: bigint
    settledPurchaseCost: bigint
    settledProfit: bigint
    hasAllocations: boolean
    outstandingContractual: bigint
    outstandingPurchaseCost: bigint
    settlements: string[]
  }>()
  const reservations = new Map<string, bigint>()
  for (const contract of facility.contracts) {
    if (!validDay(contract?.value_date)) return refused('invalid_date')
    if (contract.currency !== facility.currency) return refused('currency_mismatch')
    if (contract.contract_facility !== facility.facility || !identifier(contract.id) || contracts.has(contract.id) ||
        !contractStates.has(contract.state) || contract.value_date < start) return refused('invalid_contract')
    const purchaseCost = minorUnits(contract.purchase_cost, facility.currency)
    const agreedProfit = nonNegativeMinor(contract.agreed_profit, facility.currency)
    if (!purchaseCost || agreedProfit === undefined) return refused('invalid_amount')
    const salePrice = purchaseCost + agreedProfit
    if (contract.sale_price != null && contract.sale_price !== '') {
      const declaredSalePrice = minorUnits(contract.sale_price, facility.currency)
      if (!declaredSalePrice || declaredSalePrice !== salePrice) return refused('invalid_amount')
    }
    if (purchaseCost > capacity) return refused('overcommitted_facility')
    const funded = contract.state === 'funded' || contract.state === 'repaid'
    contracts.set(contract.id, {
      day: contract.value_date,
      state: contract.state,
      purchaseCost,
      agreedProfit,
      salePrice,
      submitted: 0n,
      settled: 0n,
      settledPurchaseCost: 0n,
      settledProfit: 0n,
      hasAllocations: false,
      outstandingContractual: funded && contract.value_date <= as_of ? salePrice : 0n,
      outstandingPurchaseCost: funded && contract.value_date <= as_of ? purchaseCost : 0n,
      settlements: [],
    })
    if (funded || contract.state === 'approved') {
      reservations.set(contract.value_date, (reservations.get(contract.value_date) ?? 0n) + purchaseCost)
    }
  }

  // Group allocations by receipt id when provided.
  const allocationsByReceipt = new Map<string, AllocationRow[]>()
  for (const alloc of facility.allocations ?? []) {
    const list = allocationsByReceipt.get(alloc.receipt) ?? []
    list.push(alloc)
    allocationsByReceipt.set(alloc.receipt, list)
  }

  const receiptsSeen = new Set<string>()
  for (const receipt of facility.receipts) {
    if (!validDay(receipt?.value_date)) return refused('invalid_date')
    if (receipt.currency !== facility.currency) return refused('currency_mismatch')
    const contract = contracts.get(receipt.financing_contract)
    if (!identifier(receipt.id) || receiptsSeen.has(receipt.id) || !contract || receipt.value_date < contract.day ||
        (contract.state !== 'funded' && contract.state !== 'repaid') ||
        (receipt.state !== 'pending' && receipt.state !== 'settled' && receipt.state !== 'reversed')) {
      return refused('invalid_receipt')
    }
    receiptsSeen.add(receipt.id)
    const value = minorUnits(receipt.amount, facility.currency)
    if (!value) return refused('invalid_amount')
    if (receipt.state === 'reversed') continue

    // Validate allocations on this receipt if present.
    const allocs = allocationsByReceipt.get(receipt.id) ?? []
    let allocCost = 0n
    let allocProfit = 0n
    let allocFee = 0n
    for (const alloc of allocs) {
      if (alloc.currency !== facility.currency) return refused('currency_mismatch')
      const c = nonNegativeMinor(alloc.purchase_cost_amount, facility.currency)
      const p = nonNegativeMinor(alloc.profit_amount, facility.currency)
      const f = nonNegativeMinor(alloc.fee_amount, facility.currency)
      if (c === undefined || p === undefined || f === undefined || (c + p + f) <= 0n) return refused('invalid_allocation')
      allocCost += c
      allocProfit += p
      allocFee += f
    }
    if (allocCost + allocProfit + allocFee > value) return refused('excess_allocation')

    contract.submitted += value
    // Non-fee receipts cannot exceed total contractual sale_price (fees sit outside sale_price if allocated).
    const contractualPart = allocs.length ? allocCost + allocProfit : value
    if (contract.submitted - allocFee > contract.salePrice) return refused('excess_receipt')
    if (receipt.state === 'pending') continue

    contract.settled += contractualPart
    if (allocs.length) {
      contract.hasAllocations = true
      contract.settledPurchaseCost += allocCost
      contract.settledProfit += allocProfit
    }
    const costReduction = allocs.length
      ? allocCost
      : (contract.settled > contract.purchaseCost
        ? (contract.purchaseCost > (contract.settled - contractualPart) ? contract.purchaseCost - (contract.settled - contractualPart) : 0n)
        : contractualPart)

    if (receipt.value_date <= as_of) {
      contract.outstandingContractual -= contractualPart
      if (contract.outstandingContractual < 0n) contract.outstandingContractual = 0n
      contract.outstandingPurchaseCost -= costReduction
      if (contract.outstandingPurchaseCost < 0n) contract.outstandingPurchaseCost = 0n
      contract.settlements.push(receipt.id)
    }
    if (facility.revolving && costReduction > 0n) {
      reservations.set(receipt.value_date, (reservations.get(receipt.value_date) ?? 0n) - costReduction)
    }
  }

  // A pending receipt reserves the amount even before settlement reduces contractual balance.
  const repayable = new Set<string>()
  let principal = 0n
  let contractual = 0n
  for (const [id, contract] of contracts) {
    principal += contract.outstandingPurchaseCost
    contractual += contract.outstandingContractual
    if (contract.state === 'funded' && contract.submitted < contract.salePrice) repayable.add(id)
    const fullySettled = contract.settled === contract.salePrice &&
      (!contract.hasAllocations ||
        (contract.settledPurchaseCost === contract.purchaseCost && contract.settledProfit === contract.agreedProfit))
    if ((contract.state === 'repaid') !== fullySettled) return refused('inconsistent_settlement')
  }
  let used = 0n
  let available = as_of < start ? 0n : capacity
  for (const [day, change] of [...reservations].sort(([a], [b]) => compare(a, b))) {
    used += change
    if (used > capacity) return refused('overcommitted_facility')
    if (day <= as_of) available = capacity - used
  }
  function balance(id: string): ContractBalance | undefined {
    const contract = contracts.get(id)
    return contract && {
      amount: amountOf(contract.outstandingContractual, facility.currency),
      purchase_cost_outstanding: amountOf(contract.outstandingPurchaseCost, facility.currency),
      settlements: [...contract.settlements],
    }
  }
  return { ok: true, value: { principal, contractual, available, repayable, balance } }
}

function immutable<T>(data: T): T {
  if (data && typeof data === 'object' && !Object.isFrozen(data)) {
    Object.freeze(data)
    for (const child of Object.values(data)) immutable(child)
  }
  return data
}

/** Calculate all three results from one principal total in the limit currency. */
export function measureExposure({ as_of, borrowerLimit, facilities }: ExposureInput): Result<ExposureSnapshot> {
  if (!identifier(borrowerLimit?.id) || !identifier(borrowerLimit.borrower)) return refused('invalid_borrower_limit')
  if (!isCurrencyCode(borrowerLimit.currency)) return refused('currency_mismatch')
  if (!validDay(as_of) || !validDay(borrowerLimit.effective_date) ||
      (borrowerLimit.end_date != null && !validDay(borrowerLimit.end_date))) return refused('invalid_date')
  if (as_of < borrowerLimit.effective_date || (borrowerLimit.end_date != null && as_of > borrowerLimit.end_date)) {
    return refused('inactive_mandate')
  }
  const limit = minorUnits(borrowerLimit.limit_amount, borrowerLimit.currency)
  if (!limit) return refused('invalid_amount')
  if (!Array.isArray(facilities) || !facilities.length ||
      facilities.some(row => !identifier(row?.facility) || row.borrower !== borrowerLimit.borrower)) {
    return refused('invalid_facility')
  }
  let outstanding = 0n
  const positions: { facility: string; amount: string }[] = []
  const selected = [...facilities].sort((a, b) => compare(a.facility, b.facility))
  for (const facility of selected) {
    if (facility.facility === positions.at(-1)?.facility) return refused('invalid_facility')
    if (facility.currency !== borrowerLimit.currency) return refused('currency_mismatch')
    const position = servicingPosition(facility, as_of)
    if (!position.ok) return position
    positions.push({ facility: facility.facility, amount: amountOf(position.value.principal, borrowerLimit.currency) })
    outstanding += position.value.principal
  }
  const headroom = limit - outstanding
  return { ok: true, value: immutable<ExposureSnapshot>({
    as_of, assessed_facilities: positions.map(row => row.facility),
    outstanding_amount: amountOf(outstanding, borrowerLimit.currency), headroom: amountOf(headroom, borrowerLimit.currency),
    outcome: headroom < 0n ? 'over_limit' : 'within_limit',
    provenance: { version: 1, borrowerLimit: structuredClone(borrowerLimit), facilities: structuredClone(selected), positions },
  }) }
}

/** Each omitted boundary is open. A single day is a valid funding period. */
export function validFundingPeriod(start: unknown, end: unknown) {
  if (start != null && (typeof start !== 'string' || !validDay(start))) return false
  if (end != null && (typeof end !== 'string' || !validDay(end))) return false
  return start == null || end == null || start <= end
}

/** Approval and funding use the contract value date. A missing contractual boundary leaves that end open. */
export function withinFundingWindow(value_date: string, utilisation_date?: string, maturity_date?: string) {
  return validDay(value_date) && validFundingPeriod(utilisation_date, maturity_date) &&
    (utilisation_date === undefined || value_date >= utilisation_date) &&
    (maturity_date === undefined || value_date <= maturity_date)
}

/**
 * A pending receipt can close its funded financing contract ONLY when full contractual `sale_price`
 * (`purchase_cost + agreed_profit`, and both cost & profit components if allocated) is settled.
 */
export function settlement(line: Omit<Facility, 'borrower'>, receiptId: string): Result<'funded' | 'repaid'> {
  const receipt = line.receipts.find(item => item.id === receiptId)
  if (!receipt || receipt.state !== 'pending') return refused('invalid_receipt')
  const contract = line.contracts.find(item => item.id === receipt.financing_contract)
  if (!contract || contract.state !== 'funded') return refused('invalid_receipt')
  const receipts = line.receipts.map(item => item === receipt ? { ...item, state: 'settled' } : item)
  const position = servicingPosition({ ...line, receipts }, receipt.value_date)
  if (position.ok) return { ok: true, value: 'funded' }
  if (position.error.code !== 'inconsistent_settlement') return position
  const contracts = line.contracts.map(item => item === contract ? { ...item, state: 'repaid' } : item)
  const closed = servicingPosition({ ...line, contracts, receipts }, receipt.value_date)
  return closed.ok ? { ok: true, value: 'repaid' } : closed
}
