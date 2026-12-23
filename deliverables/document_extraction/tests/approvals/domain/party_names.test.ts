/** Matching a party's name as a document writes it to the Directory records it may mean. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import { matchParty, nameWords } from '#domain/text/party_names'

const directory = [
  { id: 'najd', name: 'Najd Logistics Holdings' },
  { id: 'alwaha', name: 'Al-Waha Commercial Bank' },
  { id: 'rajhi', name: 'شركة الراجحي المصرفية للاستثمار' },
  { id: 'gulf-1', name: 'Gulf Capital' },
  { id: 'gulf-2', name: 'Gulf Capital Partners' },
]

test('legal forms, punctuation, spacing and Arabic letter variants do not tell parties apart', () => {
  // Given names as documents write them
  const names = [
    'NAJD LOGISTICS HOLDINGS L.L.C.', 'Najd Logistics Holdings Company Ltd', 'Alwaha Commercial Bank', 'AL WAHA COMMERCIAL BANK',
    'شركة الرّاجحي المصرفيّة للإستثمار ش.م.ع', 'Gulf Capital Partners LLC', 'Gulf', 'Riyadh Cement Company', 'LLC',
  ]
  // When each is matched against the Directory
  // Then one same name is a match, several similar ones are left to the person, and no record means a new party
  Approval.verify(import.meta.url, 'matches', {
    words: nameWords('شركة الرّاجحي المصرفيّة للإستثمار ش.م.ع'),
    ...Object.fromEntries(names.map(name => [name, matchParty(name, directory)])),
  })
})
