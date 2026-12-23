/**
 * Check a single term loan against repayments explicitly described as principal, in the same currency.
 * The check can raise a question. It can never replace the commitment, infer a missing figure or treat
 * an interest-inclusive instalment, a revolving balance or a partial table as the amount borrowed.
 * @module
 */
import { asciiDigits, defineResolver, parseMoney, plainDecimal, type Candidate, type PageText, type Span } from '@a27/document-extraction'
import { fields, gap, object, pageSpan, property, record, statedValues, type Owner } from '#extraction/records'

type Loan = Readonly<{ owner: Owner<'facility'>; principal: bigint; currency: string }>

/** Thousandths preserve even a single fils. Decline finer precision rather than rounding it. */
function units(amount: string) {
  if (!/^\d+(?:\.\d{1,3})?$/.test(amount)) return
  const [whole, fraction = ''] = amount.split('.')
  return BigInt(whole + fraction.padEnd(3, '0'))
}

function singleLoan(candidates: readonly Candidate[]): Loan | undefined {
  const keys = new Set(candidates.filter(row => row.record.object === object('facility')).map(row => row.record.key))
  if (keys.size !== 1) return
  const [key] = keys
  const structures = statedValues(candidates, property('facility', 'draw_structure'))
  const other = (['financing_form', 'purpose'] as const).some(kind => statedValues(candidates, property('facility', kind)).length)
  if (key !== 'loan' && (!structures.length || other || structures.some(row => row.value !== 'term'))) return
  const amounts = new Set(statedValues(candidates, property('facility', 'commitment_amount')).map(row => row.value))
  const currencies = new Set(statedValues(candidates, property('facility', 'currency')).map(row => row.value))
  const [amount] = amounts, [currency] = currencies
  if (amounts.size !== 1 || currencies.size !== 1 || typeof amount !== 'string' || typeof currency !== 'string') return
  const principal = units(amount)
  if (principal !== undefined) return { owner: record('facility', key), principal, currency }
}

const EQUAL = [
  /\bprincipal\s+(?:(?:is|shall be)\s+)?(?:repayable|repaid)\s+in\s+(\d{1,5})\s+equal\s+(?:(?:semi-annual|annual|quarterly|monthly)\s+)?instal{1,2}ments\s+of\s+/gi,
  /\b(\d{1,5})\s+equal\s+(?:(?:semi-annual|annual|quarterly|monthly)\s+)?principal\s+instal{1,2}ments\s+of\s+/gi,
  /[أا]صل\s+(?:القرض|التسهيل)\s+على\s+(\d{1,5})\s+قسط(?:اً|ًا|ا)?\s+متساوي(?:اً|ًا|ا)?[،,]?\s+(?:قيمة|مقدار)\s+كل\s+(?:قسط|منها)\s+/gu,
]
const HEADER = /(?:\bprincipal repayment schedule\b|مقدار القسط المستحق سدادا لأصل|جدول سداد أصل القرض)[^\n]*/iu
const TOTAL = /\btotal\b|المجموع|الإجمالي/iu
const INTEREST = /\b(?:interest|fees?)\b|فوائد|فائدة|رسوم/iu
const COUNT = /يسدد\s+أصل\s+(?:المبلغ\s+المسحوب\s+من\s+)?القرض\s+على\s+\d{1,5}[^\n؛]{0,32}/u

function equalPayments(page: PageText, text: string, loan: Loan): Candidate[] {
  const add: Candidate[] = []
  for (const match of EQUAL.flatMap(pattern => [...text.matchAll(pattern)])) {
    const from = match.index + match[0].length
    const money = parseMoney(text.slice(from, from + 64))
    if (!money.ok || money.value.start || money.value.value.currency !== loan.currency) continue
    const end = from + money.value.end
    if (INTEREST.test(text.slice(end, end + 60).split(/[.\n؛]/)[0])) continue
    const payment = units(money.value.value.amount)
    const span = pageSpan(page, match.index, end)
    if (payment !== undefined && BigInt(match[1]) * payment !== loan.principal) {
      add.push(gap(loan.owner, 'commitment_amount', 'conflict', span, 'facilities.principal_mismatch'))
    }
    if (page.origin === 'ocr') add.push(gap(loan.owner, 'repayment_profile', 'uncertain', span, 'facilities.scan_review'))
  }
  return add
}

/** A two-column table with a numbered row for each instalment, followed by its printed total. */
function table(page: PageText, text: string, loan: Loan): Candidate[] {
  const heading = HEADER.exec(text)
  if (!heading) return []
  const arabic = /أصل/.test(heading[0])
  const lines = [...text.matchAll(/[^\n]+/g)].filter(line => line.index > heading.index && line[0].trim())
  const subtitle = lines[0] && !/\d/.test(lines[0][0]) ? lines.shift()![0] : ''
  const header = text.slice(text.lastIndexOf('\n', heading.index) + 1, heading.index) + heading[0] + ' ' + subtitle
  if (INTEREST.test(header) || /\b(?:partial|interim|remaining|outstanding)\b|جزئي|المتبقي/i.test(header)) return []
  const currency = header.match(/\b[A-Z]{3}\b/)?.[0] ?? (/الدينار الكويتي/.test(header) ? 'KWD' : undefined)
  if (currency && currency !== loan.currency) return []
  let total: bigint | undefined, sum = 0n, complete = true
  const amounts: Span[] = []
  let printed: Span | undefined
  for (const { 0: line, index } of lines) {
    if (INTEREST.test(line)) return []
    const numbers = [...line.matchAll(/\d[\d,.]*/g)]
    if (TOTAL.test(line) || (page.origin === 'ocr' && /المج.وع/.test(line))) {
      const money = parseMoney(line)
      if (money.ok && money.value.value.currency !== loan.currency) return []
      if (numbers.length === 1 && TOTAL.test(line)) total = units(plainDecimal(numbers[0][0]) ?? '')
      printed = pageSpan(page, index, index + line.length)
      break
    }
    const sequence = numbers[arabic ? 1 : 0], figure = numbers[arabic ? 0 : 1]
    const payment = figure && units(plainDecimal(figure[0]) ?? '')
    if (numbers.length !== 2 || sequence?.[0] !== String(amounts.length + 1) || payment === undefined ||
        !/^[\d,.\s|]+$/.test(line)) complete = false
    if (payment === undefined) continue
    amounts.push(pageSpan(page, index, index + line.length))
    sum += payment
  }
  if (!amounts.length) return []
  // A damaged table cannot determine a total. Show examples and the total without citing the whole page.
  const evidence = amounts.slice(0, 2)
  if (printed) evidence.push(printed)
  const comparable = currency && complete && total !== undefined
  if (comparable && (total !== loan.principal || sum !== total)) {
    return evidence.map(span => gap(loan.owner, 'commitment_amount', 'conflict', span, 'facilities.principal_mismatch'))
  }
  return page.origin === 'ocr' ? evidence.map(span => gap(loan.owner, 'repayment_profile', 'uncertain', span,
    comparable ? 'facilities.scan_review' : 'facilities.schedule_unclear')) : []
}

export const principalRepayment = defineResolver({
  key: 'facilities.principal_repayment', version: 1, targets: fields('facility', ['commitment_amount', 'repayment_profile']),
  run(candidates, _, { document, documentKind }) {
    if (documentKind !== 'facility_agreement') return {}
    const loan = singleLoan(candidates)
    if (!loan) return {}
    return { add: document.pages.flatMap(page => {
      const text = asciiDigits(page.text).replace(/[\u200e\u200f]/g, ' ')
      const count = page.origin === 'ocr' && COUNT.exec(text)
      const add = [...equalPayments(page, text, loan), ...table(page, text, loan)]
      if (count) add.push(gap(loan.owner, 'repayment_profile', 'uncertain',
        pageSpan(page, count.index, count.index + count[0].length), 'facilities.scan_review'))
      return add
    }) }
  },
})
