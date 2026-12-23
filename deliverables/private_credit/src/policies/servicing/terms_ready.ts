/** No money is allocated, transferred, drawn or closed under an agreement whose terms are not released. @module */
import { unreleasedReasons } from '#policies/reasons'

/** The states a servicing policy reads. Undefined when a link cannot be followed. */
export type AgreementState = Readonly<{ agreement?: string; facility?: string }>

export const termsReady = {
  key: 'terms_ready', label: { en: 'The facility terms are ready', ar: 'شروط التسهيل جاهزة' },
  refusal: unreleasedReasons.under_review, passes: ({ agreement }: { agreement?: string }) => agreement === 'ready',
}
