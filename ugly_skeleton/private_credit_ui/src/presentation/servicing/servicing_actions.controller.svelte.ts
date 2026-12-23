/** Keep a servicing form and its retry receipt within one installation and one catalog revision. @module */
import type { ActionField, ActionSpec, ActionTarget, BlockedAction, Issue, Locale, OntologyReader, Page, Reason, WorkClient } from '@a27/ontology-sdk'
import type { AllocateCommitments } from '../../application/ports/outbound/commands'
import { RetryKey } from '@a27/core/primitives'

type Inputs = Record<string, string>
const defaults = (fields: ActionField[]): Inputs =>
  Object.fromEntries(fields.map(field => [field.name, String(field.value ?? '')]))

/** A successful write remounts the tables. Keep only the affected table in the current session. */
export class ServicingReceipt {
  #timer?: ReturnType<typeof setTimeout>
  saved = $state.raw<{ installationId: string; tableId: string }>()

  confirm(installationId: string, tableId: string) {
    this.clear()
    this.saved = { installationId, tableId }
    this.#timer = setTimeout(() => this.clear(), 4000)
  }

  clear() {
    clearTimeout(this.#timer)
    this.saved = undefined
  }
}

export class ServicingActionsController {
  #read = 0
  #disposed = false
  readonly #retry = new RetryKey()
  #locale: Locale = 'en'
  #recordId?: string
  #cursors: string[] = []
  page = $state.raw<Page>()
  previous = $state(false)
  selected = $state('')
  actions = $state.raw<ActionSpec[]>([])
  loading = $state(true)
  saving = $state(false)
  error = $state<Issue>()
  /** Why the last submission was refused, when a rule refused it. */ reasons = $state.raw<readonly Reason[]>()
  #withheld = $state.raw<BlockedAction[]>([])
  #blocked = $state.raw<BlockedAction[]>([])
  /** What the rules hold back: for the selected record, or else for a new one. */
  blocked = $derived(this.selected ? this.#blocked : this.#withheld)
  create = $state.raw<ActionSpec[]>([])
  form = $state.raw<ActionSpec>()
  inputs = $state<Inputs>({})
  lenders = $state<Inputs[]>([])
  allocation = $derived(this.form?.name === 'add_commitment')
  repeated = $derived(this.allocation ? this.form!.fields.filter(f => f.name === 'commitment_lender' || f.name === 'amount') : [])
  shared = $derived(this.form?.fields.filter(f => !this.repeated.includes(f)) ?? [])

  constructor(
    private readonly client: WorkClient,
    private readonly batch: AllocateCommitments,
    private readonly target: ActionTarget,
    private readonly query: OntologyReader['query'],
    private readonly revision: string,
    private readonly tableId: string,
    private readonly rows: boolean,
    private readonly receipt: ServicingReceipt,
  ) {}

  get saved() {
    return this.receipt.saved?.tableId === this.tableId && this.receipt.saved.installationId === this.target.installationId
  }

  dispose() {
    this.#disposed = true
    this.#read++
  }

  async load(locale = this.#locale) {
    this.#locale = locale
    const read = ++this.#read
    this.loading = true
    this.error = undefined
    try {
      const [result, held, first] = await Promise.all([
        this.client.availableActions({ ...this.target, locale }),
        this.client.blockedActions({ ...this.target, locale }),
        this.rows && this.query({ tableId: this.tableId, revision: this.revision, locale, limit: 25 }),
      ])
      if (read !== this.#read) return
      if (first && !first.ok) return this.refuse(first.error)
      // A record grant can allow settlement without allowing creation at the object level.
      if (!result.ok && (!first || result.error !== 'denied')) return this.refuse(result.error)
      this.create = result.ok ? result.value : []
      this.#withheld = held.ok ? held.value : []
      this.page = first ? first.value : undefined
      this.previous = false
      this.#cursors = []
      this.selected = ''
      this.actions = []
      if (this.form) {
        const refreshed = this.create.find(a => a.id === this.form?.id)
        if (!refreshed || refreshed.expectedRevision !== this.form.expectedRevision) return this.refuse('stale')
        this.form = refreshed
      }
    } catch {
      if (read === this.#read) this.refuse('unavailable')
    } finally {
      if (read === this.#read) this.loading = false
    }
  }

  async select(recordId: string) {
    if (this.saving || this.loading) return
    this.cancel()
    this.receipt.clear()
    this.actions = []
    this.#blocked = []
    this.selected = recordId
    if (!recordId) return
    const read = ++this.#read
    this.loading = true
    try {
      const target = { ...this.target, recordId, locale: this.#locale }
      const [result, held] = await Promise.all([this.client.availableActions(target), this.client.blockedActions(target)])
      if (read !== this.#read) return
      if (!result.ok) return this.refuse(result.error)
      this.actions = result.value
      this.#blocked = held.ok ? held.value : []
    } catch {
      if (read === this.#read) this.refuse('unavailable')
    } finally {
      if (read === this.#read) this.loading = false
    }
  }

  async move(forward: boolean) {
    if (this.loading || this.saving || !this.rows || (forward ? !this.page?.cursor : !this.previous)) return
    this.cancel()
    this.receipt.clear()
    const read = ++this.#read
    const next = forward ? [...this.#cursors, this.page!.cursor!] : this.#cursors.slice(0, -1)
    this.loading = true
    try {
      const result = await this.query({
        tableId: this.tableId, revision: this.revision, locale: this.#locale, limit: 25, cursor: next.at(-1),
      })
      if (read !== this.#read) return
      if (!result.ok) return this.refuse(result.error)
      this.#cursors = next
      this.previous = !!next.length
      this.page = result.value
      this.selected = ''
      this.actions = []
    } catch {
      if (read === this.#read) this.refuse('unavailable')
    } finally {
      if (read === this.#read) this.loading = false
    }
  }

  private refuse(issue: Issue) {
    this.cancel()
    this.create = []
    this.#withheld = []
    this.actions = []
    this.#blocked = []
    this.selected = ''
    this.page = undefined
    this.error = issue
  }

  begin(action: ActionSpec) {
    if (this.saving || this.loading) return
    this.receipt.clear()
    this.error = undefined
    this.form = action
    this.#recordId = this.actions.includes(action) ? this.selected : undefined
    this.inputs = defaults(this.shared)
    if (this.allocation) this.addLender()
  }

  addLender() {
    this.lenders.push(defaults(this.repeated))
  }

  cancel() {
    this.#retry.reset()
    this.#recordId = undefined
    this.form = undefined
    this.inputs = {}
    this.lenders = []
    this.error = undefined
    this.reasons = undefined
  }

  async save() {
    if (!this.form || this.saving || this.loading || this.#disposed) return
    const { id: actionId, expectedRevision } = this.form
    const target = { ...this.target, actionId, ...(this.#recordId && { recordId: this.#recordId }) }
    const requestId = this.#retry.for([target, expectedRevision, this.inputs, this.lenders])
    this.saving = true
    this.error = undefined
    this.reasons = undefined
    try {
      const result = this.allocation
        ? await this.batch({ requestId, steps: this.lenders.map((lender, index) => ({
          ...target, ref: 'lender-' + (index + 1), values: { ...this.inputs, ...lender },
        })) })
        : await this.client.executeAction({ ...target, requestId, expectedRevision, values: { ...this.inputs } })
      if (result.ok) this.receipt.confirm(this.target.installationId, this.tableId)
      if (this.#disposed) return
      if (!result.ok) {
        if (result.error === 'denied' || result.error === 'stale') return this.refuse(result.error)
        this.reasons = result.reasons
        this.error = result.error === 'invalid' || result.error === 'unsupported' ? result.error : 'unavailable'
        return
      }
      this.cancel()
      await this.load()
    } catch {
      if (!this.#disposed) this.error = 'unavailable'
    } finally {
      this.saving = false
    }
  }
}
