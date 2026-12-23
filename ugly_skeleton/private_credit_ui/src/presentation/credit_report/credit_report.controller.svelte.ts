/** Retain the reporting day and the save receipt while the installation refreshes. @module */
import type { Objects } from '../../objects'
import { civilDateIn, localTimeZone } from '@a27/core/primitives'
import { RetryKey } from '@a27/core/primitives'

export class CreditReportController {
  readonly #objects: Pick<Objects, 'perform'>
  readonly #retry = new RetryKey()
  asOf = $state('')
  busy = $state(false)
  receipt = $state<{ installationId: string; borrowerLimitId: string; date: string; ok: boolean }>()

  constructor(
    objects: Pick<Objects, 'perform'>,
    timeZone: string = localTimeZone(),
    now: () => number = Date.now,
  ) {
    this.#objects = objects
    this.asOf = civilDateIn(now(), timeZone)
  }

  async save(installationId: string, borrowerLimitId: string) {
    if (this.busy || !this.asOf || !borrowerLimitId) return
    const date = this.asOf
    const requestId = this.#retry.for({ installationId, borrowerLimitId, date })
    this.receipt = undefined
    this.busy = true
    try {
      const result = await this.#objects.perform({ requestId, installationId, expectedRevision: null,
        object: 'credit_risk.exposure_check', action: 'measure_exposure', values: { borrower_limit: borrowerLimitId, as_of: date } })
      if (result.ok) this.#retry.reset()
      this.receipt = { installationId, borrowerLimitId, date, ok: result.ok }
    } finally {
      this.busy = false
    }
  }
}
