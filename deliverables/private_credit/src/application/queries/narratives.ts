/** Private Credit explicitly selects narrative fields from the reader's live object projection. @module */
import type { Locale } from '@a27/ontology-sdk'
import type { ObjectClient, ObjectInfo, SuiteObjects } from '@a27/ontology-sdk/objects'
import { describesRepayment } from '#domain/repayment_profile'

export async function creditNarratives(
  objects: ObjectClient<SuiteObjects>,
  type: ObjectInfo,
  scope: { installationId: string; locale: Locale },
  id?: string,
) {
  const request = { ...scope, ...(id && { where: { id } }) }
  if (type.object === 'facilities.facility') {
    const property = 'repayment_profile'
    const field = type.properties.find(p => p.name === property)
    if (!field) return []
    const rows = await objects.find({ ...request, object: type.object })
    if (!rows.ok) return []
    return rows.value.objects.flatMap(({ id, revision, values }) => {
      const { facility_name: title, repayment_profile: text } = values
      return revision && title && text && describesRepayment(text, title)
        ? [{ id, revision, title, text, property, label: field.label }]
        : []
    })
  }
  if (type.object === 'covenant_monitoring.covenant_test') {
    const property = 'review_note'
    const field = type.properties.find(p => p.name === property)
    if (!field) return []
    const rows = await objects.find({ ...request, object: type.object })
    if (!rows.ok) return []
    return rows.value.objects.flatMap(({ id, revision, values: { title, review_note: text } }) =>
      revision && title && text ? [{ id, revision, title, text, property, label: field.label }] : [],
    )
  }
  return []
}
