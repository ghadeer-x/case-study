/** A signed compliance certificate: the period it covers and the ratios it reports. @module */
import type { ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'

const { actions } = suite.covenant_monitoring.compliance_certificate

export const complianceCertificate = {
  object: suite.covenant_monitoring.compliance_certificate,
  commands: { add_certificate: new StateChange(actions.add_certificate) },
} satisfies ObjectBinding<'covenant_monitoring.compliance_certificate'>
