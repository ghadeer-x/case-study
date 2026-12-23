/** Double-entry accounting book for one fund or legal entity. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { AccountingBook } from '#domain/accounting'

type K = 'accounting.accounting_book'
const { actions } = suite.accounting.accounting_book

class AddBook implements ActionCommand<K, 'add_book'> {
  readonly action = actions.add_book
  execute(_request: ActionRequest<K>): Result<ActionOutcome<K>> {
    return { ok: true, value: {} }
  }
}

export const accountingBook = {
  object: suite.accounting.accounting_book,
  read: ({ id, values, links }) => AccountingBook.of({ ...values, ...links, id }),
  commands: {
    add_book: new AddBook(),
  },
} satisfies ObjectBinding<K, AccountingBook>
