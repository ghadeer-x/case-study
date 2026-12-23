/**
 * Parties that sign agreements are recorded as Directory organizations.
 *
 * Rules:
 * - The blueprint is named by its permanent ID from the release manifest.
 * @module
 */
import { defineRegister } from '@a27/document-extraction'

/** blueprint:directory in packages/suites/releases/bundled.json. */
export const DIRECTORY_BLUEPRINT = '72611911-4cba-4e2e-8d48-7fbf0929990c'

export const directoryOrganizations = defineRegister({
  blueprint: { id: DIRECTORY_BLUEPRINT, name: 'directory' },
  object: 'object:directory.organization',
  action: 'action:directory.organization.add_organization',
  name: 'display_name',
})
