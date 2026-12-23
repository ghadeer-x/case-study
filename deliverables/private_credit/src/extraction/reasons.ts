/**
 * Why a term of a facility agreement or an amendment letter needs a person, in the words the import shows.
 *
 * Rules:
 * - A reason states what the documents say. It never says which side is right.
 * @module
 */
import { contradictions } from '#domain/contract'

export const reasons = {
  'facilities.scan_review': {
    en: 'Check this term against the scanned page.', ar: 'يمكنك مراجعة هذا البند في صورة الصفحة.' },
  'facilities.scan_disagreement': {
    en: 'The two readings differ. Check the scanned page.', ar: 'اختلفت القراءتان. المرجع هو صورة الصفحة.' },
  'facilities.principal_mismatch': {
    en: 'The principal and repayment figures disagree.', ar: 'يختلف مبلغ القرض عن مجموع أقساط أصل القرض.' },
  'facilities.schedule_unclear': {
    en: 'Check the principal instalments and their total on the scanned page.', ar: 'تحتاج أقساط أصل القرض ومجموعها إلى مراجعة في صورة الصفحة.' },
  'facilities.interest_rate': {
    en: 'Check the stated interest rate separately from the margin.', ar: 'تحتاج نسبة الفائدة المذكورة إلى مراجعة مستقلة عن هامش الفائدة.' },
  'facilities.words_figures_differ': {
    en: 'The amount in words is not the amount in figures.', ar: 'المبلغ بالكلمات يختلف عن المبلغ بالأرقام.' },
  'facilities.currency_not_stated': {
    en: 'The amount has no currency.', ar: 'المبلغ مذكور بلا عملة.' },
  // The contract decides these two, for a typed letter as well.
  'facilities.letter_before_agreement': contradictions.letter_before_agreement,
  'facilities.clause_of_another_covenant': contradictions.clause_of_another_covenant,
  'facilities.covenant_not_read': {
    en: 'A covenant here could not be read. Check the passage.', ar: 'تعذّرت قراءة أحد التعهّدات هنا، والمقطع بحاجة إلى مراجعة.' },
  'facilities.threshold_not_stated': {
    en: 'The covenant gives no figure to measure against.', ar: 'لا يحدد التعهّد رقماً يُقاس به.' },
  'facilities.schedule_not_attached': {
    en: 'The agreement refers to this attachment, and the document does not include it.', ar: 'تشير الاتفاقية إلى هذا الملحق، والمستند لا يتضمنه.' },
  'facilities.grid_not_read': {
    en: 'A pricing table here could not be read. Check the passage.', ar: 'تعذّرت قراءة جدول تسعير هنا، والمقطع بحاجة إلى مراجعة.' },
  'facilities.security_not_read': {
    en: 'A security here could not be read. Check the passage.', ar: 'تعذّرت قراءة أحد الضمانات هنا، والمقطع بحاجة إلى مراجعة.' },
  'facilities.change_not_read': {
    en: 'The letter changes this, and the change could not be read.', ar: 'يعدّل الخطاب هذا الشرط، وتعذّرت قراءة التعديل.' },
} as const

export type Reason = keyof typeof reasons
