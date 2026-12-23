/** Money moves only on an active facility. A cancelled, matured or repaid one takes no new step. @module */
import type { AgreementState } from '#policies/servicing/terms_ready'

export const facilityActive = {
  key: 'facility_active', label: { en: 'The facility is active', ar: 'التسهيل نشط' },
  refusal: { en: 'The facility is no longer active', ar: 'لم يعد هذا التسهيل نشطاً' },
  passes: ({ facility }: AgreementState) => facility === 'active',
}
