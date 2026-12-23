/**
 * English wording for facility agreements and amendment letters. Add phrases here; no rule needs to change.
 *
 * Rules:
 * - Comparison phrases are obligations only ("shall not exceed"). A bare "below", as in the Najd step-down
 *   condition, is a description and must not create a covenant.
 * - "Debt to EBITDA" is only a candidate for leverage until the agreement's own definition confirms it.
 * - A word list for a choice names every choice the Suite declares, so a renamed one fails to compile here.
 * @module
 */
import { type Lexicon } from '@a27/document-extraction'
import type { SuiteObjects } from '@a27/ontology-sdk/objects'

type Facility = { [K in 'draw_structure' | 'financing_form' | 'purpose']: NonNullable<SuiteObjects['facilities.facility']['properties'][K]> }
type Covenant = SuiteObjects['facilities.covenant']['properties']
type Security = SuiteObjects['facilities.security']['properties']['security_type']
export type Choices = Record<'party_role', Record<SuiteObjects['facilities.agreement_party']['properties']['role'], unknown>> &
  Record<'draw_structure', Record<Facility['draw_structure'], unknown>> &
  Record<'financing_form', Record<Facility['financing_form'], unknown>> & Record<'purpose', Record<Facility['purpose'], unknown>> &
  Record<'covenant_metric', Record<Covenant['metric'], unknown>> & Record<'comparison', Record<Covenant['operator'], unknown>> &
  Record<'test_frequency', Record<Covenant['frequency'], unknown>> &
  Record<'rate_type', Record<SuiteObjects['facilities.pricing_term']['properties']['rate_type'], unknown>> &
  Record<'security_type', Record<Exclude<Security, 'share_pledge' | 'account_pledge'>, unknown>> &
  Record<'pledged_asset', Record<Extract<Security, 'share_pledge' | 'account_pledge'>, unknown>>

export const lexiconEn = {
  party_role: {
    beneficiary: { terms: ['Beneficiary', 'Borrower', 'Obligor', 'Company', 'Customer'] },
    financier: { terms: ['Financier', 'Lender', 'Bank', 'Original Lender'] },
    guarantor: { terms: ['Guarantor', 'Original Guarantor', 'Corporate Guarantor'] },
    agent: { terms: ['Facility Agent', 'Agent', 'Administrative Agent'] },
    security_trustee: { terms: ['Security Trustee', 'Security Agent', 'Collateral Agent'] },
  },
  draw_structure: {
    term: { terms: ['term loan', 'term loan facility', 'term facility'] },
    revolving: { terms: ['revolving credit facility', 'revolving credit', 'revolving facility', 'revolving loan', 'revolving'] },
  },
  financing_form: { murabaha: { terms: ['murabaha', 'murabaha facility', 'commodity murabaha', 'commodity murabaha facility'] } },
  purpose: { capital_expenditure: { terms: ['capex', 'capex facility', 'capital expenditure facility'] } },
  // "Interest Period" is a length of time in either kind of agreement, so the word alone decides nothing.
  rate_type: {
    interest: { terms: ['Interest accrues', 'Interest shall accrue', 'Interest is payable', 'bear interest', 'Interest Rate', 'rate of interest', 'interest at'] },
    profit_rate: { terms: ['Profit accrues', 'Profit shall accrue', 'Profit is payable', 'Profit Rate', 'rate of profit', 'Profit Margin', 'profit at'] },
  },
  benchmark: {
    SAIBOR: { terms: ['SAIBOR'] }, SOFR: { terms: ['SOFR', 'Term SOFR'] }, SONIA: { terms: ['SONIA'] },
    EURIBOR: { terms: ['EURIBOR'] }, EIBOR: { terms: ['EIBOR'] },
  },
  margin: { margin: { terms: ['Margin', 'Applicable Margin', 'Interest Margin'] } },
  step_down: { step_down: { terms: ['reducing to', 'reduced to', 'stepping down to', 'steps down to', 'falling to'] } },
  covenant_section: { covenants: { terms: ['Financial Covenants', 'Financial Covenant', 'Covenants', 'Financial Condition'] } },
  covenant_metric: {
    leverage: { terms: ['Leverage', 'Leverage Ratio', 'Net Leverage', 'Total Net Leverage'], candidates: ['Debt to EBITDA', 'Net Debt to EBITDA'] },
    debt_service_cover: { terms: ['Debt Service Cover Ratio', 'Debt Service Coverage Ratio', 'DSCR'] },
    interest_cover: { terms: ['Interest Cover Ratio', 'Interest Coverage Ratio', 'Interest Cover', 'ICR'] },
    tangible_net_worth: { terms: ['Tangible Net Worth', 'Minimum Tangible Net Worth', 'Consolidated Tangible Net Worth'] },
    liquidity: { terms: ['Liquidity', 'Minimum Liquidity'] },
  },
  comparison: {
    lte: { terms: ['shall not exceed', 'must not exceed', 'shall not be greater than', 'shall not be more than', 'shall be no greater than'] },
    gte: { terms: ['shall not be less than', 'must not be less than', 'shall be at least', 'must be at least', 'shall be no less than'] },
    lt: { terms: ['shall be less than', 'must be less than', 'shall be below', 'must be below'] },
    gt: { terms: ['shall be greater than', 'must be greater than', 'shall exceed', 'must exceed'] },
  },
  test_frequency: {
    monthly: { terms: ['monthly', 'each month'] },
    quarterly: { terms: ['quarterly', 'each Quarter Date', 'each quarter'] },
    semi_annually: { terms: ['semi-annually', 'semi-annual', 'half-yearly', 'each half year'] },
    annually: { terms: ['annually', 'each year', 'yearly'] },
  },
  security_type: {
    mortgage: { terms: ['mortgage', 'legal mortgage'] },
    assignment: { terms: ['assignment'] },
    pledge: { terms: ['pledge'] },
    charge: { terms: ['charge', 'fixed charge', 'floating charge'] },
    guarantee: { terms: ['guarantee', 'corporate guarantee'] },
  },
  /** What a pledge covers decides which kind it is. */
  pledged_asset: {
    share_pledge: { terms: ['shares', 'share capital', 'equity interests'] },
    account_pledge: { terms: ['account', 'accounts'] },
  },
  ranking: {
    'first-ranking': { terms: ['first-ranking', 'first ranking', 'first priority', 'first-priority'] },
    'second-ranking': { terms: ['second-ranking', 'second ranking', 'second priority'] },
    'pari passu': { terms: ['pari passu'] },
  },
  amendment_change: { change: { terms: ['increased', 'reduced', 'amended', 'decreased', 'changed', 'tightened', 'relaxed', 'raised', 'lowered', 'set', 'extended', 'prolonged', 'shortened', 'brought forward', 'shall be'] } },
} satisfies Lexicon & Choices
