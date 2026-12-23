/**
 * Validate each Suite document against its Format 1 schema.
 * Keep source values intact. In particular, a string must never become a boolean or number.
 * @module
 */
import { Ajv, type ErrorObject } from 'ajv'
import { pointer, type Report, type SuiteDocument } from '#domain/model'
import schema from '#schemas/v1/suite.schema.json' with { type: 'json' }

const ajv = new Ajv({
  schemas: [schema],
  strict: true,
  allErrors: true,
  // The oneOf branches require fields declared on their parent object.
  strictRequired: false,
  allowUnionTypes: true,
  ownProperties: true,
})

function location(error: ErrorObject): string {
  const key = error.params.additionalProperty ?? error.params.missingProperty ?? error.propertyName
  return key === undefined ? error.instancePath : error.instancePath + pointer(key)
}

export function validateShape(document: SuiteDocument, report: Report): void {
  if (document.kind !== 'messages' && document.data.format !== 1) {
    report(document, '/format', 'unsupported_format', 'Expected Suite format 1.')
    return
  }

  const validate = ajv.getSchema(schema.$id + '#/definitions/' + document.kind)
  if (!validate) throw new Error('Missing bundled Suite schema for ' + document.kind)
  if (validate(document.data)) return

  // When a union fails, prefer the diagnostic closest to the offending source field.
  const errors = validate.errors!
  const error = errors.reduce((best, item) =>
    item.instancePath.length > best.instancePath.length ||
    (item.instancePath === best.instancePath && item.keyword === 'additionalProperties') ? item : best)
  report(document, location(error), 'invalid_schema', error.message ?? 'Invalid Suite definition.')
}
