/** Browser controls for the Private Credit sections of an authorized application Page. @module */
export { CreditReportController } from '../presentation/credit_report/credit_report.controller.svelte'
export { default as CreditReport } from '../presentation/credit_report/credit_report.svelte'
export { ServicingReceipt } from '../presentation/servicing/servicing_actions.controller.svelte'
export const loadServicingActions = () =>
  import('../presentation/servicing/servicing_actions.svelte').then(m => m.default)
export const loadCreditSection = () =>
  import('./credit_section.svelte').then(m => m.default)
