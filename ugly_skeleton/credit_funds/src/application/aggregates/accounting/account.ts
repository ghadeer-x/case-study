/** Chart-of-accounts line with unique `account_code` per accounting book. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, Change, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { Account } from '#domain/accounting'

type K = 'accounting.account'
const { actions } = suite.accounting.account

const uniqueAccountCode = {
  key: 'duplicate_account_code',
  words: {
    en: 'An account with this code already exists in the accounting book.',
    ar: 'يوجد حساب بهذا الرمز مسبقاً في الدفتر المحاسبي.',
  },
  holds: ({ proposed, scope }: Change<K>) => scope.unique(proposed, ['book', 'account_code']),
}

class AddAccount implements ActionCommand<K, 'add_account'> {
  readonly action = actions.add_account
  execute(_request: ActionRequest<K>): Result<ActionOutcome<K>> {
    return { ok: true, value: {} }
  }
}

export const account = {
  object: suite.accounting.account,
  read: ({ id, values, links }) => Account.of({ ...values, ...links, id }),
  across: [uniqueAccountCode],
  commands: {
    add_account: new AddAccount(),
  },
} satisfies ObjectBinding<K, Account>
