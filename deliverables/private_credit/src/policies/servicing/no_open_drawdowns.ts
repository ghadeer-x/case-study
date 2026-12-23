/** A facility closes only when no drawdown is still requested, approved or unpaid. @module */
export type FacilityCloseFacts = Readonly<{ agreement?: string; openDrawdowns: number }>

export const noOpenDrawdowns = {
  key: 'no_open_drawdowns', label: { en: 'No open drawdowns remain', ar: 'لا توجد سحوبات مفتوحة' },
  refusal: { en: 'The facility still has open or unpaid drawdowns', ar: 'لا يزال على هذا التسهيل سحوبات مفتوحة أو غير مسدّدة' },
  passes: ({ openDrawdowns }: FacilityCloseFacts) => openDrawdowns === 0,
}

/** The drawdown states that keep a facility open. */
export const OPEN_DRAWDOWN_STATES: ReadonlySet<string> = new Set(['requested', 'approved', 'funded'])
