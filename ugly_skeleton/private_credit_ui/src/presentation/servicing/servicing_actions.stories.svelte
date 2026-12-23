<script module lang="ts">
  import { QuaternaryButton } from '@a27/naseej/foundation/button/index.js'
  import { defineMeta } from '@storybook/svelte-vite'
  import { choose } from '@a27/naseej/storybook/select'
  import { expect, fn, waitFor } from 'storybook/test'
  import { getTextDirection } from '../../paraglide/runtime.js'
  import * as m from '../../paraglide/messages.js'
  import type { ActionRequest, ActionSpec, Descriptor, OntologyReader, WorkClient } from '@a27/ontology-sdk'
  import type { AllocationRequest, AllocationResult } from '../../application/ports/outbound/commands'
  import ServicingActions from './servicing_actions.svelte'
  // The preview sets the page language from the Storybook locale. Every message names it, as the component does.
  const storyLocale = () => (document.documentElement.lang === 'ar' ? 'ar' : 'en')

  const { Story } = defineMeta({ title: 'Private Credit/Loan servicing', component: ServicingActions, tags: ['autodocs'] })

  // Sample installed field names, funding amounts, and mixed-language lender names.
  const table: Descriptor = {
    id: 'allocations', installationId: 'loans', suite: 'تمويل · Credit', application: 'خدمة القروض · Servicing',
    kind: 'block', label: 'التزامات · Commitments', columns: [{ id: 'title', label: 'العنوان · Title', kind: 'text' }],
    actionTarget: { objectTypeId: 'commitment', rows: false },
  }
  const allocate: ActionSpec = {
    id: 'allocate', name: 'add_commitment', label: 'تسجيل الالتزام · Add commitment', expectedRevision: null,
    fields: [
      { name: 'currency', label: 'العملة · Currency', kind: 'text', required: true, value: 'SAR' },
      { name: 'commitment_lender', label: 'المُقرض · Lender', kind: 'relationship', required: true,
        options: [{ id: 'a', label: 'الواحة · Al Waha ١' }, { id: 'b', label: 'Najd · نجد 2' }] },
      { name: 'amount', label: 'المبلغ · Amount', kind: 'text', required: true },
    ],
  }
  const query = fn<OntologyReader['query']>(async () => ({ ok: true, value: { rows: [] } }))
  const executeAction = fn(async (_request: ActionRequest) => ({ ok: true as const, value: { recordId: 'a', revisionId: 'v2' } }))
  const client = (overrides: Partial<WorkClient> = {}): WorkClient => ({
    async availableActions() { return { ok: true, value: [allocate] } },
    async blockedActions() { return { ok: true, value: [] } },
    async work() { return { ok: false, error: 'unsupported' } },
    async advance() { return { ok: false, error: 'unsupported' } },
    executeAction, ...overrides,
  })
  const batch = fn(async (_request: AllocationRequest): Promise<AllocationResult> => ({ ok: true }))
  const payments: Descriptor = { ...table, id: 'payments', actionTarget: { objectTypeId: 'payment', rows: true } }
  const settlement: ActionSpec = { id: 'settle', name: 'settle_repayment', label: 'تسوية · Settle', expectedRevision: 'v1', fields: [] }
  const paymentsQuery = fn<OntologyReader['query']>(async ({ cursor }) => ({
    ok: true, value: cursor
      ? { rows: [{ id: 'payment-2', cells: { title: 'قسط · Payment 2' } }] }
      : { rows: [{ id: 'payment-1', cells: { title: 'قسط · Payment 1' } }], cursor: 'more' },
  }))
  const collector = client({
    async availableActions({ recordId }) { return { ok: true, value: recordId === 'payment-2' ? [settlement] : [] } },
  })
  const create: ActionSpec = { id: 'request', name: 'add_drawdown', label: 'طلب تمويل · Request funding',
    expectedRevision: null, fields: [{ name: 'title', label: 'العنوان · Title', kind: 'text', required: true }] }
  const funding = client({ async availableActions() { return { ok: true, value: [create] } } })
  const refusal = fn(async (_input: ActionRequest) => ({ ok: false as const, error: 'denied' as const }))
  const revoked = { ...funding, executeAction: refusal }
  const requests: Descriptor = { ...table, id: 'funding', actionTarget: { objectTypeId: 'drawdown', rows: false } }
</script>

<script lang="ts">
  let revision = $state(1)
</script>

{#snippet template(args: { client: WorkClient; table: Descriptor; query: OntologyReader['query'] })}
  <ServicingActions table={args.table} client={args.client} query={args.query} locale={storyLocale()} revision="v1" {batch}/>
{/snippet}

{#snippet narrow(args: { client: WorkClient })}
  <div class="max-w-72">
    <ServicingActions {table} client={args.client} {query} locale={storyLocale()} revision="v1" {batch}/>
  </div>
{/snippet}

{#snippet refreshable()}
  <ServicingActions table={requests} client={funding} {query} locale={storyLocale()} revision={String(revision)} {batch}/>
  <!-- Simulate the catalog refresh that the host performs after a save or a grant change. -->
  <QuaternaryButton label={m.private_credit__servicing__refresh({}, { locale: storyLocale() })} onclick={() => revision++}/>
{/snippet}

<!-- Both lender amounts share one currency and one Save button. -->
<Story name="Allocation between two lenders" {template} args={{ table, query, client: client() }}
  play={async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: allocate.label }))
    await choose(userEvent, canvas.getByRole('combobox'), 'a')
    await userEvent.type(canvas.getByLabelText(allocate.fields[2].label), '70.00')
    await userEvent.click(canvas.getByRole('button', { name: m.private_credit__servicing__addLender({}, { locale: storyLocale() }) }))
    await choose(userEvent, canvas.getAllByRole('combobox')[1], 'b')
    await userEvent.type(canvas.getAllByLabelText(allocate.fields[2].label)[1], '30.00')
    await expect(canvas.getByLabelText(allocate.fields[0].label)).toHaveValue('SAR')
    await expect(canvas.getByRole('button', { name: m.private_credit__servicing__save({}, { locale: storyLocale() }) })).toBeEnabled()
    await expect(batch).not.toHaveBeenCalled()
  }}/>

<!-- A pending discovery request has no enabled action. -->
<Story name="Loading" {template} args={{ table, query, client: client({ availableActions: () => new Promise(() => {}) }) }}
  play={async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(m.private_credit__servicing__loading({}, { locale: storyLocale() }))
    await expect(canvas.queryByRole('button')).toBeNull()
  }}/>

<!-- An operator can lose permission while filling in the funding form. -->
<Story name="A refusal clears private input" {template} args={{ table: requests, query, client: revoked }}
  play={async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: create.label }))
    await userEvent.type(canvas.getByRole('textbox'), 'التمويل ١')
    await userEvent.click(canvas.getByRole('button', { name: m.private_credit__servicing__save({}, { locale: storyLocale() }) }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(m.private_credit__servicing__denied({}, { locale: storyLocale() }))
    await expect(canvas.queryByRole('form')).toBeNull()
    await expect(canvas.queryByRole('button', { name: create.label })).toBeNull()
    await expect(refusal).toHaveBeenCalledTimes(1)
    await expect(canvas.getByRole('button', { name: m.private_credit__servicing__refresh({}, { locale: storyLocale() }) })).toHaveFocus()
  }}/>

<!-- At phone width, removing an allocation keeps the other lender and returns focus to that row. -->
<Story name="An operator removes a draft allocation" template={narrow} args={{ client: client() }}
  play={async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: allocate.label }))
    await choose(userEvent, canvas.getByRole('combobox'), 'a')
    await userEvent.click(canvas.getByRole('button', { name: m.private_credit__servicing__addLender({}, { locale: storyLocale() }) }))
    await choose(userEvent, canvas.getAllByRole('combobox')[1], 'b')
    await userEvent.click(canvas.getAllByRole('button', { name: m.private_credit__servicing__removeLender({}, { locale: storyLocale() }) })[0])
    await expect(canvas.getByRole('combobox')).toHaveAttribute('data-value', 'b')
    await expect(canvas.getByRole('combobox')).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByRole('button', { name: allocate.label })).toHaveFocus()
    await expect(batch).not.toHaveBeenCalled()
  }}/>

<!-- An installation with no permitted creation action offers no input. -->
<Story name="No actions" {template} args={{ table, query, client: client({ async availableActions() { return { ok: true, value: [] } } }) }}
  play={async ({ canvas }) => {
    await expect(canvas.queryByRole('form')).toBeNull()
    await expect(canvas.queryByRole('button')).toBeNull()
  }}/>

<!-- A transfer needs two lenders. Until then the screen says so in place of the button. -->
<Story name="A held action says why" {template} args={{ table, query, client: client({
  availableActions: async () => ({ ok: true, value: [] }),
  blockedActions: async () => ({ ok: true, value: [{ id: 'transfer', name: 'transfer_commitment', label: 'نقل الالتزام · Transfer',
    reasons: [{ key: 'too_few_lenders', label: { en: 'A transfer needs two lenders', ar: 'يحتاج النقل إلى مُقرضَين' } }] }] }) }) }}
  play={async ({ canvas }) => {
    await expect(await canvas.findByRole('list', { name: m.private_credit__servicing__blocked({}, { locale: storyLocale() }) }))
      .toHaveTextContent(storyLocale() === 'ar' ? 'يحتاج النقل إلى مُقرضَين' : 'A transfer needs two lenders')
    await expect(canvas.queryByRole('button')).toBeNull()
  }}/>

<!-- A catalog update preserves confirmation and discards any draft opened under earlier permissions. -->
<Story name="A new catalog clears the open form and retains the last save" template={refreshable}
  play={async ({ canvas, userEvent }) => {
    const refresh = canvas.getByRole('button', { name: m.private_credit__servicing__refresh({}, { locale: storyLocale() }) })
    await userEvent.click(await canvas.findByRole('button', { name: create.label }))
    await userEvent.type(canvas.getByRole('textbox'), 'قسط ٢')
    await userEvent.click(canvas.getByRole('button', { name: m.private_credit__servicing__save({}, { locale: storyLocale() }) }))
    await expect(await canvas.findByText(m.private_credit__servicing__saved({}, { locale: storyLocale() }))).toBeVisible()
    await userEvent.click(refresh)
    await expect(await canvas.findByText(m.private_credit__servicing__saved({}, { locale: storyLocale() }))).toBeVisible()
    await expect(executeAction).toHaveBeenCalledWith({
      installationId: 'loans', objectTypeId: 'drawdown', actionId: 'request', requestId: expect.any(String),
      expectedRevision: null, values: { title: 'قسط ٢' },
    })
    await userEvent.click(canvas.getByRole('button', { name: create.label }))
    await userEvent.type(canvas.getByRole('textbox'), 'قسط ٣')
    await userEvent.click(refresh)
    await expect(canvas.queryByRole('form')).toBeNull()
    await userEvent.click(await canvas.findByRole('button', { name: create.label }))
    await expect(canvas.getByRole('textbox')).toHaveValue('')
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByRole('button', { name: create.label })).toHaveFocus()
  }}/>

<!-- Each lender has an amount. One request covers both commitments even when the result must be retried. -->
<Story name="A retry preserves the whole allocation" {template} args={{ table, query, client: client() }}
  play={async ({ canvas, userEvent }) => {
    batch.mockResolvedValueOnce({ ok: false, error: 'unavailable' })
    await userEvent.click(await canvas.findByRole('button', { name: allocate.label }))
    const currency = canvas.getByLabelText(allocate.fields[0].label)
    await expect(currency).toHaveFocus()
    await expect(canvas.getByRole('form').closest('[dir]')).toHaveAttribute('dir', getTextDirection(storyLocale()))
    await choose(userEvent, canvas.getByRole('combobox'), 'a')
    await userEvent.type(canvas.getByLabelText(allocate.fields[2].label), '70.00')
    await userEvent.click(canvas.getByRole('button', { name: m.private_credit__servicing__addLender({}, { locale: storyLocale() }) }))
    const second = canvas.getAllByRole('combobox')[1]
    await expect(second).toHaveFocus()
    await choose(userEvent, second, 'b')
    await userEvent.type(canvas.getAllByLabelText(allocate.fields[2].label)[1], '30.00')
    const save = canvas.getByRole('button', { name: m.private_credit__servicing__save({}, { locale: storyLocale() }) })
    await userEvent.click(save)
    await expect(await canvas.findByRole('alert')).toHaveTextContent(m.private_credit__servicing__unavailable({}, { locale: storyLocale() }))
    await userEvent.click(save)
    await expect(await canvas.findByText(m.private_credit__servicing__saved({}, { locale: storyLocale() }))).toBeVisible()
    const step = { installationId: 'loans', objectTypeId: 'commitment', actionId: 'allocate' }
    await expect(batch).toHaveBeenCalledTimes(2)
    await expect(batch.mock.calls[0][0]).toEqual(batch.mock.calls[1][0])
    await expect(batch.mock.calls[1][0]).toEqual({ requestId: expect.any(String), steps: [
      { ...step, ref: 'lender-1', values: { commitment_lender: 'a', amount: '70.00', currency: 'SAR' } },
      { ...step, ref: 'lender-2', values: { commitment_lender: 'b', amount: '30.00', currency: 'SAR' } },
    ] })
    await expect(query).not.toHaveBeenCalled()
    await expect(executeAction).not.toHaveBeenCalled()
  }}/>

<!-- An operator pages to a pending payment and settles only the selected record. -->
<Story name="An operator settles a payment on the next page" {template}
  args={{ table: payments, client: collector, query: paymentsQuery }}
  play={async ({ canvas, userEvent }) => {
    const picker = await canvas.findByRole('combobox', { name: m.private_credit__servicing__record({}, { locale: storyLocale() }) })
    await expect(picker).not.toHaveTextContent('payment-1')
    await choose(userEvent, picker, 'payment-1')
    await expect(await canvas.findByText(m.private_credit__servicing__readOnly({}, { locale: storyLocale() }))).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: m.private_credit__servicing__next({}, { locale: storyLocale() }) }))
    await waitFor(() => expect(paymentsQuery).toHaveBeenCalledWith(expect.objectContaining({ tableId: 'payments', cursor: 'more', limit: 25 })))
    await choose(userEvent, canvas.getByRole('combobox'), /Payment 2/)
    await expect(canvas.getByRole('combobox')).toHaveAttribute('data-value', 'payment-2')
    await userEvent.click(await canvas.findByRole('button', { name: settlement.label }))
    await expect(await canvas.findByText(m.private_credit__servicing__saved({}, { locale: storyLocale() }))).toBeVisible()
    await expect(executeAction).toHaveBeenCalledWith({
      installationId: 'loans', objectTypeId: 'payment', recordId: 'payment-2', actionId: 'settle',
      requestId: expect.any(String), expectedRevision: 'v1', values: {},
    })
    await expect(canvas.getByRole('combobox')).toHaveAttribute('data-value', '')
    await expect(canvas.queryByRole('button', { name: settlement.label })).toBeNull()
  }}/>
