/**
 * A fictional committee's standing product resolution for the demo.
 * It covers Murabaha pricing only. It does not certify a transaction or establish ownership of an asset.
 * @module
 */
export const demoMurabahaResolution = Object.freeze({
  id: 'DEMO-MUR-01',
  simulation: true,
  members: Object.freeze(['Demo Chair', 'Demo Member A', 'Demo Member B']),
  financing_form: 'murabaha',
  rate_type: 'profit_rate',
} as const)
