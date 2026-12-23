/** Generated from the Suite definitions by `release:sync`. Change the definitions, not this file. @module */
import type { ByteSize, CalendarDay, CurrencyCode, Percent, PixelCount, RecordId, Timestamp } from '#values/domain_types'
/** An amount in one currency. It has no more decimal places than the currency, such as two for riyals and three for Kuwaiti dinars. */
export interface MoneyValue {
  amount: `${number}`
  currency: CurrencyCode
}
/** Every value type the release declares, by name. */
export type SuiteValueTypes = {
  money: MoneyValue
}
export type SuiteObjects = {
  /** Any recorded part of a credit agreement that a passage of the document can support and a reviewer can question, such as a party, a facility, a price or a covenant. */
  agreement_term: {
    states: string
    properties: {}
    links: {}
    actions: {}
  }
  /** Any person or organization that can take part in a contract or a contact. */
  party: {
    states: string
    properties: {
      display_name: string
    }
    links: {}
    actions: {}
  }
  /** Anything that occupies a span of time, with a start and an end. */
  schedule: {
    states: string
    properties: {
      title: string
      scheduled_start: Timestamp
      scheduled_end: Timestamp
    }
    links: {}
    actions: {}
  }
  /** Anything with a title and a state that someone has to finish, such as a task or a review. */
  work_item: {
    states: string
    properties: {
      title: string
    }
    links: {}
    actions: {}
  }
  /** A chart-of-accounts classification line in an accounting book. */
  'accounting.account': {
    states: never
    properties: {
      /** Unique chart-of-accounts code within the accounting book. */ account_code: string
      /** Descriptive title of the ledger account, such as Murabaha receivable or Deferred Murabaha profit. */ account_name: string
      /** Financial statement element classified by this account. */ account_class: 'asset' | 'contra_asset' | 'liability' | 'equity' | 'income' | 'expense'
      /** Whether increases to this account are posted as debits or credits. */ normal_balance: 'debit' | 'credit'
    }
    links: {
      /** The book whose chart of accounts contains this account. */ book: { to: 'accounting.accounting_book'; many: false }
    }
    actions: {
      add_account: { book: RecordId<'accounting.accounting_book'>; account_code: string; account_name: string; account_class: 'asset' | 'contra_asset' | 'liability' | 'equity' | 'income' | 'expense'; normal_balance: 'debit' | 'credit' }
    }
  }
  /** A self-contained double-entry general ledger for one fund or legal entity. */
  'accounting.accounting_book': {
    states: never
    properties: {
      /** Name identifying this accounting book. */ book_name: string
      /** Functional reporting currency of the book. */ currency: string
      /** Reporting framework governing recognition and measurement in this book. */ accounting_standard: 'ifrs_saudi'
      /** Version identifier of the accounting policy applied to postings in this book. */ policy_version: string
      /** Identifier of this ledger book in an external ERP or accounting system. */ external_ref: string | null
    }
    links: {
      /** The financing fund whose books this accounting book maintains. */ book_fund: { to: 'investments.fund'; many: false }
      /** The legal organization whose books this accounting book maintains. */ book_entity: { to: 'directory.organization'; many: false }
    }
    actions: {
      add_book: { book_name: string; currency: string; accounting_standard: 'ifrs_saudi'; policy_version: string; external_ref?: string | null; book_fund?: RecordId<'investments.fund'> | null; book_entity?: RecordId<'directory.organization'> | null }
    }
  }
  /** An immutable balanced double-entry accounting record for one economic event. */
  'accounting.journal_entry': {
    states: 'posted' | 'reversed'
    properties: {
      /** Reporting period date on which the entry is posted in the books. */ accounting_date: CalendarDay
      /** Date the underlying economic event occurred. */ effective_date: CalendarDay
      /** Single currency shared by every debit and credit line in this entry. */ currency: string
      /** Plain explanation of the economic event recorded by this journal entry. */ description: string
      /** Version of the accounting policy governing this posting. */ policy_version: string
      /** Reference to the financing contract, receipt or acquisition event that originated this entry. */ source_event_ref: string | null
      /** Audit reference of the reviewer or batch that approved this entry. */ approval_ref: string | null
      /** Voucher identifier from an external ERP or accounting feed. */ external_ref: string | null
    }
    links: {
      /** The accounting book in which this entry is posted. */ book: { to: 'accounting.accounting_book'; many: false }
      /** Earlier posted journal entry offset by this reversal entry. */ reverses: { to: 'accounting.journal_entry'; many: false }
      /** The financing contract whose funding or closure triggered this journal entry. */ posting_contract: { to: 'financing_servicing.financing_contract'; many: false }
      /** The settled borrower receipt posted by this journal entry. */ posting_receipt: { to: 'financing_servicing.receipt'; many: false }
      /** The indirect portfolio acquisition recorded by this journal entry. */ posting_acquisition: { to: 'investments.portfolio_acquisition'; many: false }
      /** The dated valuation and ECL snapshot posted by this journal entry. */ posting_valuation: { to: 'investments.position_valuation'; many: false }
    }
    actions: {
      post_journal: { book: RecordId<'accounting.accounting_book'>; accounting_date: CalendarDay; effective_date: CalendarDay; currency: string; description: string; policy_version: string; source_event_ref?: string | null; approval_ref?: string | null; external_ref?: string | null; reverses?: RecordId<'accounting.journal_entry'> | null; posting_contract?: RecordId<'financing_servicing.financing_contract'> | null; posting_receipt?: RecordId<'financing_servicing.receipt'> | null; posting_acquisition?: RecordId<'investments.portfolio_acquisition'> | null; posting_valuation?: RecordId<'investments.position_valuation'> | null }
      mark_reversed: Record<string, never>
    }
  }
  /** One debit or credit posting line belonging to a balanced journal entry. */
  'accounting.journal_line': {
    states: never
    properties: {
      /** Whether this line debits or credits its ledger account. */ side: 'debit' | 'credit'
      /** Positive monetary amount posted on this debit or credit line. */ amount: `${number}`
      /** Currency of the line, matching its parent journal entry. */ currency: CurrencyCode
      /** Optional note detailing this specific debit or credit line. */ memo: string | null
    }
    links: {
      /** The balanced journal entry containing this line. */ entry: { to: 'accounting.journal_entry'; many: false }
      /** The chart-of-accounts line debited or credited. */ account: { to: 'accounting.account'; many: false }
    }
    groups: {
      line_amount: { type: 'money'; parts: { amount: 'amount'; currency: 'currency' } }
    }
    actions: {
      add_line: { entry: RecordId<'accounting.journal_entry'>; account: RecordId<'accounting.account'>; side: 'debit' | 'credit'; amount: `${number}`; currency: CurrencyCode; memo?: string | null }
    }
  }
  /** A planned appointment with a start and an end time. */
  'calendar.calendar_event': {
    states: 'scheduled' | 'completed' | 'cancelled'
    properties: {
      /** A short name that tells people what the appointment is about. */ title: string
      /** The date and time when the appointment begins. */ scheduled_start: Timestamp
      /** The date and time when the appointment finishes. It is later than the start. */ scheduled_end: Timestamp
      /** The place or online address where the appointment is held. */ location: string | null
      /** Further details, such as the agenda. */ description: string | null
    }
    links: {}
    actions: {
      schedule: { title: string; scheduled_start: Timestamp; scheduled_end: Timestamp; location?: string | null; description?: string | null }
      edit_details: { title?: string; location?: string | null; description?: string | null }
      reschedule: { scheduled_start?: Timestamp; scheduled_end?: Timestamp }
      complete: Record<string, never>
      cancel: Record<string, never>
    }
  }
  /** One idea or subject that materials can be classified under. It stays the same when its labels change. */
  'classification.concept': {
    states: 'active' | 'retired'
    properties: {
      /** The one English label shown for the concept. It is unique within its scheme. */ label_en: string
      /** The one Arabic label shown for the concept. It is unique within its scheme. */ label_ar: string
      /** Other English words people use for the same concept. */ aliases_en: string[]
      /** Other Arabic words people use for the same concept. */ aliases_ar: string[]
      /** What the concept covers and leaves out, in English. */ definition_en: string | null
      /** What the concept covers and leaves out, in Arabic. */ definition_ar: string | null
    }
    links: {
      /** The one set of concepts this concept belongs to. */ scheme: { to: 'classification.scheme'; many: false }
      /** More general concepts that include this one. A concept can never include itself. */ broader: { to: 'classification.concept'; many: true }
      /** More specific concepts that this one includes. */ narrower: { to: 'classification.concept'; many: true }
      /** Concepts worth reading together that do not include one another. */ related: { to: 'classification.concept'; many: true }
      /** Every material classified under this concept. */ materials: { to: 'source_material.material'; many: true }
    }
    actions: {
      add_concept: { scheme: RecordId<'classification.scheme'>; label_en: string; label_ar: string; aliases_en?: string[] | null; aliases_ar?: string[] | null; definition_en?: string | null; definition_ar?: string | null; broader?: RecordId<'classification.concept'>[] | null; related?: RecordId<'classification.concept'>[] | null }
      edit_concept: { label_en?: string; label_ar?: string; aliases_en?: string[] | null; aliases_ar?: string[] | null; definition_en?: string | null; definition_ar?: string | null; broader?: RecordId<'classification.concept'>[] | null; related?: RecordId<'classification.concept'>[] | null }
      remove_related: { related?: RecordId<'classification.concept'>[] | null }
      retire_concept: Record<string, never>
    }
  }
  /** A named set of concepts used together to classify materials, such as a list of subjects. */
  'classification.scheme': {
    states: never
    properties: {
      /** The scheme's name for English readers. No other scheme uses it. */ name_en: string
      /** The scheme's name for Arabic readers. No other scheme uses it. */ name_ar: string
    }
    links: {}
    actions: {
      add_scheme: { name_en: string; name_ar: string }
      edit_scheme: { name_en?: string; name_ar?: string }
    }
  }
  /** An entry in the address book that holds personal notes about one person or organization. */
  'contacts.contact': {
    states: never
    properties: {
      /** The informal name used for this contact in the address book. */ nickname: string | null
      /** How the owner of the address book knows this contact, such as colleague or friend. */ personal_relationship: string | null
      /** Whether the contact also appears in the favorites list. */ favorite: boolean
      /** A free note about the contact. It is separate from the shared directory. */ note: string | null
    }
    links: {
      /** The directory record of the person or organization this contact is about. */ party: { to: 'party'; many: false }
      /** Every recorded way to reach this contact. */ contact_points: { to: 'contacts.contact_point'; many: true }
    }
    actions: {
      add_contact: { party: RecordId<'party'>; nickname?: string | null; personal_relationship?: string | null; favorite?: boolean; note?: string | null }
      edit_contact: { nickname?: string | null; personal_relationship?: string | null; favorite?: boolean; note?: string | null }
    }
  }
  /** One way to reach a contact, such as a phone number or an email address. */
  'contacts.contact_point': {
    states: never
    properties: {
      /** Whether this is an email address, a phone number, a website or a social profile. */ kind: 'email_address' | 'phone_number' | 'website' | 'social_profile'
      /** The kinds of message or call this contact point accepts, such as SMS or voice call. */ channels: ('voice_call' | 'sms' | 'whatsapp' | 'email' | 'direct_message' | 'web')[]
      /** The email address, phone number or web address itself. A social profile has none, because it links to the account. */ value: string | null
    }
    links: {
      /** The address book entry this contact point belongs to. */ contact: { to: 'contacts.contact'; many: false }
      /** The directory account a social profile contact point refers to. */ social_account: { to: 'directory.social_account'; many: false }
    }
    actions: {
      add_contact_point: { contact: RecordId<'contacts.contact'>; kind: 'email_address' | 'phone_number' | 'website' | 'social_profile'; value?: string | null; channels?: ('voice_call' | 'sms' | 'whatsapp' | 'email' | 'direct_message' | 'web')[] | null; social_account?: RecordId<'directory.social_account'> | null }
      edit_contact_point: { value?: string | null; channels?: ('voice_call' | 'sms' | 'whatsapp' | 'email' | 'direct_message' | 'web')[] | null; social_account?: RecordId<'directory.social_account'> | null }
    }
  }
  /** The signed statement a borrower sends to report its financial ratios for a period. */
  'covenant_monitoring.compliance_certificate': {
    states: never
    properties: {
      /** The last day of the period the certificate reports on. */ period_end: CalendarDay
      /** The exact stored version of the signed certificate. */ document_revision: string
    }
    links: {
      /** The contract whose ratios the certificate reports. */ certificate_agreement: { to: 'facilities.agreement'; many: false }
    }
    actions: {
      add_certificate: { period_end: CalendarDay; document_revision: string; certificate_agreement?: RecordId<'facilities.agreement'> }
    }
  }
  /** One check of a financial covenant on one contractual date. It compares the reported ratio with the limit in force on that date. */
  'covenant_monitoring.covenant_test': {
    states: 'open' | 'cleared' | 'reviewed'
    properties: {
      /** A short name that tells this test from the others. */ title: string
      /** The contractual day the covenant is measured on. It decides which limit applies. */ test_date: CalendarDay
      /** The value the signed certificate reports for the ratio. */ observed_ratio: `${number}` | null
      /** The page or clause of the certificate that states the ratio. */ locator: string | null
      /** Whether the ratio meets the limit. The business rules calculate it. It is inconclusive until there is a certificate. */ outcome: 'compliant' | 'exception' | 'inconclusive'
      /** Why the test was opened */ opening_reason: string
      /** How the result was reached from the certificate */ assessment_reason: string | null
      /** Whether the outcome still waits for a certificate and an observed ratio. */ provisional: boolean
      /** Whether an earlier result of this test was outside the limit. A reviewer then has to confirm any new result. */ breached_before: boolean
      /** The person who signs off the outcome. */ reviewer: string | null
      /** What the reviewer concluded about the outcome. */ review_note: string | null
    }
    links: {
      /** The borrower's certificate the ratio was read from. */ certificate: { to: 'covenant_monitoring.compliance_certificate'; many: false }
      /** The borrower's promise that this test measures. */ tested_covenant: { to: 'facilities.covenant'; many: false }
      /** The limit in force on the test date. The business rules select it. */ applied_limit: { to: 'facilities.covenant_limit'; many: false }
    }
    actions: {
      add_test: { title: string; test_date: CalendarDay; opening_reason: string; tested_covenant?: RecordId<'facilities.covenant'> }
      finalize_test: { certificate?: RecordId<'covenant_monitoring.compliance_certificate'> | null; observed_ratio?: `${number}` | null; locator?: string | null; assessment_reason?: string | null; applied_limit?: RecordId<'facilities.covenant_limit'> | null }
      refinalize_test: { certificate?: RecordId<'covenant_monitoring.compliance_certificate'> | null; observed_ratio?: `${number}` | null; locator?: string | null; assessment_reason?: string | null; applied_limit?: RecordId<'facilities.covenant_limit'> | null }
      clear_test: Record<string, never>
      record_review: { reviewer?: string | null; review_note?: string | null }
    }
  }
  /** The most principal a lender agrees to have outstanding with one borrower, in one currency. */
  'credit_risk.borrower_limit': {
    states: never
    properties: {
      /** The currency the limit is set in. Only facilities in this currency count. */ currency: CurrencyCode
      /** The highest permitted total of outstanding principal. */ limit_amount: `${number}`
      /** The first day the limit applies. */ effective_date: CalendarDay
      /** The last day the limit applies. Empty when no end is set. */ end_date: CalendarDay | null
    }
    links: {
      /** The organization whose total debt is limited. */ borrower: { to: 'party'; many: false }
      /** The connected corporate group covered by this limit, when the limit applies at group level rather than to a single organization. */ obligor_group: { to: 'credit_risk.obligor_group'; many: false }
    }
    groups: {
      limit: { type: 'money'; parts: { amount: 'limit_amount'; currency: 'currency' } }
    }
    actions: {
      add_borrower_limit: { borrower?: RecordId<'party'> | null; obligor_group?: RecordId<'credit_risk.obligor_group'> | null; currency: CurrencyCode; limit_amount: `${number}`; effective_date: CalendarDay; end_date?: CalendarDay | null }
    }
  }
  /** A measurement of what one borrower owes on one date, compared with its limit. It never changes after it is recorded. */
  'credit_risk.exposure_check': {
    states: never
    properties: {
      /** The day the balance is measured for. */ as_of: CalendarDay
      /** The principal funded and not yet repaid on that day. The business rules calculate it. */ outstanding_amount: `${number}`
      /** The limit minus the outstanding principal. A negative amount shows how far the limit is exceeded. */ headroom: `${number}`
      /** Whether the outstanding principal is within the limit. */ outcome: 'within_limit' | 'over_limit'
    }
    links: {
      /** The borrower limit the balance is compared with. */ borrower_limit: { to: 'credit_risk.borrower_limit'; many: false }
      /** Every facility of the borrower that the measurement counted. The business rules select them. */ assessed_facilities: { to: 'facilities.facility'; many: true }
    }
    actions: {
      measure_exposure: { borrower_limit: RecordId<'credit_risk.borrower_limit'>; as_of: CalendarDay; assessed_facilities?: RecordId<'facilities.facility'>[] }
    }
  }
  /** A set of legally connected organizations whose credit exposures are aggregated for single-group concentration and large-exposure limits. */
  'credit_risk.obligor_group': {
    states: never
    properties: {
      /** The name identifying the connected corporate group. */ group_name: string
      /** Optional identifier linking this group to an external credit registry or core banking system. */ external_ref: string | null
    }
    links: {}
    actions: {
      add_obligor_group: { group_name: string; external_ref?: string | null }
    }
  }
  /** An organization belonging to a connected obligor group, with its corporate relationship kind. */
  'credit_risk.obligor_group_member': {
    states: 'active' | 'removed'
    properties: {
      /** Whether the organization is the parent, a subsidiary, or an affiliate within the group. */ relationship_kind: 'parent' | 'subsidiary' | 'affiliate'
    }
    links: {
      /** The connected corporate group this organization belongs to. */ obligor_group: { to: 'credit_risk.obligor_group'; many: false }
      /** The Directory organization included in this obligor group. */ organization: { to: 'party'; many: false }
    }
    actions: {
      add_group_member: { obligor_group: RecordId<'credit_risk.obligor_group'>; organization: RecordId<'party'>; relationship_kind: 'parent' | 'subsidiary' | 'affiliate' }
      remove_group_member: Record<string, never>
    }
  }
  /** The period during which a person holds a position at an organization. */
  'directory.affiliation': {
    states: never
    properties: {
      /** The position the person holds at the organization. */ job_title: string | null
      /** The first day of the position. */ starts_on: CalendarDay | null
      /** The last day of the position. Empty while the person still holds it. */ ends_on: CalendarDay | null
    }
    links: {
      /** The person who holds the position. */ individual: { to: 'directory.person'; many: false }
      /** The organization where the position is held. */ institution: { to: 'directory.organization'; many: false }
    }
    actions: {
      add_affiliation: { individual: RecordId<'directory.person'>; institution: RecordId<'directory.organization'>; job_title?: string | null; starts_on?: CalendarDay | null; ends_on?: CalendarDay | null }
    }
  }
  /** A legal entity, such as a company, bank or government body. The same organization can borrow in one agreement and lend in another. */
  'directory.organization': {
    states: never
    properties: {
      /** The organization's name as it appears in lists and records. */ display_name: string
    }
    links: {
      /** The organization that owns or controls this one, such as the holding company of a group. Empty when it belongs to no group. */ parent: { to: 'directory.organization'; many: false }
      /** Every organization this one owns or controls directly. */ subsidiaries: { to: 'directory.organization'; many: true }
      /** Every number that identifies this organization, one under each scheme. */ identifiers: { to: 'directory.organization_identifier'; many: true }
      /** Every social account this person or organization uses. */ social_accounts: { to: 'directory.social_account'; many: true }
    }
    actions: {
      add_organization: { display_name: string; parent?: RecordId<'directory.organization'> | null }
      edit_organization: { display_name?: string; parent?: RecordId<'directory.organization'> | null }
    }
  }
  /** A number an authority gives an organization under one scheme, such as its commercial registration or its LEI. One organization can hold one under each scheme. */
  'directory.organization_identifier': {
    states: never
    properties: {
      /** Which register the number belongs to. The same number under two schemes names two different things. */ scheme: 'commercial_registration' | 'lei' | 'tax_number' | 'other'
      /** The number exactly as the register writes it. */ value: string
    }
    links: {
      /** The organization the number identifies. */ organization: { to: 'directory.organization'; many: false }
    }
    actions: {
      add_organization_identifier: { organization: RecordId<'directory.organization'>; scheme: 'commercial_registration' | 'lei' | 'tax_number' | 'other'; value: string }
      correct_organization_identifier: { scheme?: 'commercial_registration' | 'lei' | 'tax_number' | 'other'; value?: string }
    }
  }
  /** A human being. A person can be a contact or a lender, but never the borrower on a credit agreement. */
  'directory.person': {
    states: never
    properties: {
      /** The person's full name as it appears in lists and records. */ display_name: string
    }
    links: {
      /** Every social account this person or organization uses. */ social_accounts: { to: 'directory.social_account'; many: true }
    }
    actions: {
      add_person: { display_name: string }
    }
  }
  /** A profile that a person or organization uses on a social platform. */
  'directory.social_account': {
    states: never
    properties: {
      /** The social network that hosts the account, such as X or LinkedIn. */ platform: string
      /** The permanent identifier the platform gives the account. It stays the same when the handle changes. */ external_id: string | null
      /** The public user name, which its owner can change. */ handle: string | null
      /** The web address of the public profile page. */ social_profile_url: string | null
    }
    links: {
      /** The person or organization that uses the account. */ owner: { to: 'party'; many: false }
    }
    actions: {
      add_social_account: { platform: string; external_id?: string | null; handle?: string | null; social_profile_url?: string | null }
      set_owner: { owner?: RecordId<'party'> | null }
      edit_social_account: { handle?: string | null; social_profile_url?: string | null }
    }
  }
  /** The signed contract in which a lender agrees to finance a borrower. One agreement can cover several facilities. */
  'facilities.agreement': {
    states: 'in_review' | 'ready'
    properties: {
      /** The name of the contract as written on the document. */ title: string
      /** The day the contract is dated. */ agreement_date: CalendarDay
      /** The country or jurisdiction whose law the contract follows. */ governing_law: string
      /** The exact stored version of the signed contract. */ document_revision: string
      /** DEMO-MUR-01 is the fictional committee’s standing resolution for Murabaha pricing in this demo. It has no certification value. The last resolution applies only while the agreement is ready. */ shariah_resolution: string | null
    }
    links: {
      /** The imported file the agreement was read from. */ agreement_source: { to: 'source_material.material'; many: false }
    }
    actions: {
      add_agreement: { title: string; agreement_date: CalendarDay; governing_law: string; document_revision: string; agreement_source?: RecordId<'source_material.material'> | null }
      reopen_review: Record<string, never>
      mark_ready: Record<string, never>
    }
  }
  /** One organization's role on a credit agreement, such as borrower, lender, guarantor, agent or security trustee. */
  'facilities.agreement_party': {
    states: 'named' | 'withdrawn'
    properties: {
      /** The capacity in which the organization takes part in the agreement. */ role: 'beneficiary' | 'financier' | 'guarantor' | 'agent' | 'security_trustee'
      /** Whether the beneficiary is a corporate, small or medium enterprise, or individual for regulatory scope checks. */ beneficiary_type: 'corporate' | 'sme' | 'individual' | null
    }
    links: {
      /** The contract this party participates in. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The organization that holds this role on the agreement. */ party: { to: 'party'; many: false }
    }
    actions: {
      add_agreement_party: { agreement: RecordId<'facilities.agreement'>; party: RecordId<'party'>; role: 'beneficiary' | 'financier' | 'guarantor' | 'agent' | 'security_trustee'; beneficiary_type?: 'corporate' | 'sme' | 'individual' | null }
      correct_agreement_party: { party?: RecordId<'party'>; role?: 'beneficiary' | 'financier' | 'guarantor' | 'agent' | 'security_trustee'; beneficiary_type?: 'corporate' | 'sme' | 'individual' | null }
      withdraw_agreement_party: Record<string, never>
    }
  }
  /** A signed letter that changes the terms of an agreement for a period. */
  'facilities.amendment': {
    states: never
    properties: {
      /** The day the amendment letter is dated. */ letter_date: CalendarDay
      /** The first day the changed terms apply. */ effective_date: CalendarDay
      /** The last day the changed terms apply. Empty when the change is permanent. */ end_date: CalendarDay | null
      /** The only covenant test dates the changes apply to. Empty when they apply to every test in the period. */ test_dates: CalendarDay[]
      /** The numbers of the agreement clauses that the letter changes. */ clauses: string[]
      /** The exact stored version of the signed letter. */ document_revision: string
    }
    links: {
      /** The contract the letter changes. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The imported file the amendment was read from. */ amendment_source: { to: 'source_material.material'; many: false }
    }
    actions: {
      add_amendment: { agreement: RecordId<'facilities.agreement'>; letter_date: CalendarDay; effective_date: CalendarDay; end_date?: CalendarDay | null; test_dates?: CalendarDay[] | null; clauses: string[]; document_revision: string; amendment_source?: RecordId<'source_material.material'> | null }
    }
  }
  /** A borrower's promise to keep a financial measure within a limit. The limit itself is recorded separately, because it can change. */
  'facilities.covenant': {
    states: never
    properties: {
      /** The financial measure the borrower promises to keep: a ratio, or an amount such as net worth. */ metric: 'leverage' | 'debt_service_cover' | 'interest_cover' | 'tangible_net_worth' | 'liquidity'
      /** Whether the measure has to stay at or below the limit, or at or above it. */ operator: 'lte' | 'gte' | 'lt' | 'gt'
      /** How often the agreement requires a test. */ frequency: 'monthly' | 'quarterly' | 'semi_annually' | 'annually'
      /** The accounts and period used to calculate the measure, such as a consolidated basis. */ basis: string
      /** Where the agreement states the covenant, such as 5(a). An amendment letter names the covenant by this number. */ clause: string | null
      /** The attachment that defines how the measure is calculated, such as Schedule 4. */ definition_reference: string | null
    }
    links: {
      /** The contract that contains the promise. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The one facility the promise covers. Empty when it covers the whole agreement. */ facility: { to: 'facilities.facility'; many: false }
    }
    actions: {
      add_covenant: { agreement: RecordId<'facilities.agreement'>; facility?: RecordId<'facilities.facility'> | null; metric: 'leverage' | 'debt_service_cover' | 'interest_cover' | 'tangible_net_worth' | 'liquidity'; operator: 'lte' | 'gte' | 'lt' | 'gt'; frequency: 'monthly' | 'quarterly' | 'semi_annually' | 'annually'; basis: string; clause?: string | null; definition_reference?: string | null }
    }
  }
  /** The value a covenant is measured against during a period. An amendment can replace it for some dates. */
  'facilities.covenant_limit': {
    states: never
    properties: {
      /** The value the borrower has to respect, such as 4.00 for a ratio. */ threshold: `${number}`
      /** The currency of a limit on an amount, such as net worth. Empty for a ratio. */ currency: CurrencyCode | null
      /** The first day the limit applies. */ effective_date: CalendarDay
      /** The last day the limit applies. Empty when no end is set. */ end_date: CalendarDay | null
      /** The only test dates the limit applies to. Empty when it applies to every test in its period. */ test_dates: CalendarDay[]
      /** The number of the agreement clause the letter says it changes. */ clause: string | null
    }
    links: {
      /** The promise this limit measures. */ covenant: { to: 'facilities.covenant'; many: false }
      /** The amendment that introduced this limit. Empty for a limit in the original agreement. */ amendment: { to: 'facilities.amendment'; many: false }
      /** The earlier limit this one replaces while it applies. */ overrides: { to: 'facilities.covenant_limit'; many: false }
    }
    actions: {
      add_covenant_limit: { covenant: RecordId<'facilities.covenant'>; amendment?: RecordId<'facilities.amendment'> | null; overrides?: RecordId<'facilities.covenant_limit'> | null; threshold: `${number}`; currency?: CurrencyCode | null; effective_date: CalendarDay; end_date?: CalendarDay | null; test_dates?: CalendarDay[] | null; clause?: string | null }
    }
  }
  /** One line of credit under an agreement, with its own amount, currency and dates. */
  'facilities.facility': {
    states: 'active' | 'cancelled' | 'matured' | 'repaid'
    properties: {
      /** The name the agreement gives the facility, such as Facility A. */ facility_name: string
      /** Whether the facility can be drawn again after it is repaid. Only a revolving facility can. */ draw_structure: 'term' | 'revolving' | null
      /** The Islamic financing contract the facility uses, such as a murabaha. Empty for a conventional loan. */ financing_form: 'murabaha' | null
      /** What the borrower may spend the facility on, when the agreement restricts it. */ purpose: 'capital_expenditure' | null
      /** The most the borrower can draw under this facility. */ commitment_amount: `${number}`
      /** The currency of the committed amount and of every draw and repayment. */ currency: CurrencyCode
      /** The calendar day the money can be drawn, when the agreement states one. */ utilisation_date: CalendarDay | null
      /** The agreement's wording for when the money can be drawn, when it states no calendar day. */ utilisation_definition: string | null
      /** The day all remaining principal has to be repaid, when the agreement states one. */ maturity_date: CalendarDay | null
      /** The agreement's wording for when repayment falls due, when it states no calendar day. */ maturity_definition: string | null
      /** The day the facility was recorded as matured. It is never before the maturity date in force on that day. */ matured_on: CalendarDay | null
      /** Narrative summary of how financing is repaid over time, such as equal quarterly installments. */ repayment_profile: string | null
      /** The schedule or annex the agreement cites for repayment dates, when named in the repayment clause. */ repayment_schedule_reference: string | null
      /** The published rate for this facility alone, such as SOFR for dollar drawings. Empty when the pricing term gives one rate for all. */ benchmark: string | null
    }
    links: {
      /** The contract that creates this facility. */ agreement: { to: 'facilities.agreement'; many: false }
    }
    groups: {
      commitment: { type: 'money'; parts: { amount: 'commitment_amount'; currency: 'currency' } }
    }
    actions: {
      add_facility: { agreement: RecordId<'facilities.agreement'>; facility_name: string; draw_structure?: 'term' | 'revolving' | null; financing_form?: 'murabaha' | null; purpose?: 'capital_expenditure' | null; commitment_amount: `${number}`; currency: CurrencyCode; utilisation_date?: CalendarDay | null; utilisation_definition?: string | null; maturity_date?: CalendarDay | null; maturity_definition?: string | null; repayment_profile?: string | null; repayment_schedule_reference?: string | null; benchmark?: string | null }
      cancel_facility: Record<string, never>
      mature_facility: { matured_on?: CalendarDay | null }
      mark_facility_repaid: Record<string, never>
    }
  }
  /** A margin that applies instead of the stated one while a condition holds, such as leverage below 2.5:1. */
  'facilities.margin_step': {
    states: never
    properties: {
      /** The margin while the condition holds. It is the new margin, not the size of the change. */ margin_bps: `${number}`
      /** What has to be true for this margin to apply. */ condition: string
    }
    links: {
      /** The pricing this margin belongs to. */ pricing_term: { to: 'facilities.pricing_term'; many: false }
    }
    actions: {
      add_margin_step: { pricing_term: RecordId<'facilities.pricing_term'>; margin_bps: `${number}`; condition: string }
    }
  }
  /** The interest or profit a facility or a whole agreement charges: a reference rate plus a margin. */
  'facilities.pricing_term': {
    states: never
    properties: {
      /** Whether the lender earns interest or, in Islamic finance, profit. */ rate_type: 'interest' | 'profit_rate'
      /** The published market rate the margin is added to, such as SAIBOR. Empty when each facility has its own. */ benchmark: string | null
      /** The rate added to the reference rate. 100 basis points equal 1%. */ margin_bps: `${number}`
    }
    links: {
      /** The contract that sets this pricing. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The one facility this pricing applies to. Empty when it applies to the whole agreement. */ facility: { to: 'facilities.facility'; many: false }
    }
    actions: {
      add_pricing_term: { agreement: RecordId<'facilities.agreement'>; facility?: RecordId<'facilities.facility'> | null; rate_type: 'interest' | 'profit_rate'; benchmark?: string | null; margin_bps: `${number}` }
    }
  }
  /** A question about one extracted term that a person has to settle before the agreement is ready. */
  'facilities.review_item': {
    states: 'open' | 'closed'
    properties: {
      /** A short name for the question. */ title: string
      /** The field of the linked record in question. Empty for a contradiction, whose issue says what it is. */ field: string | null
      /** What is wrong or missing, such as a value that was not found. */ issue: string
      /** The value the document or the import found for the field. */ found_value: string | null
      /** The value the reviewer settles on: the found value when accepted, another when corrected. */ decided_value: string | null
      /** Why the reviewer accepted or corrected the value. */ reason: string | null
      /** The person who settled the question. */ reviewer: string | null
      /** Whether the reviewer kept the value or replaced it. */ decision: 'accept' | 'correct' | null
    }
    links: {
      /** The contract the question is about. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The facility a contradiction is about. Any other review names its record instead. */ facility: { to: 'facilities.facility'; many: false }
      /** The passage that supports the settled value. */ evidence: { to: 'facilities.term_evidence'; many: false }
      /** The record the question is about, such as the pricing whose margin needs a decision. */ subject: { to: 'agreement_term'; many: false }
    }
    actions: {
      add_review_item: { title: string; subject?: RecordId<'agreement_term'> | null; field?: string | null; agreement: RecordId<'facilities.agreement'>; evidence?: RecordId<'facilities.term_evidence'> | null; issue: string; found_value?: string | null }
      resolve_review: { decision?: 'accept' | 'correct' | null; decided_value?: string | null; evidence?: RecordId<'facilities.term_evidence'> | null; reviewer?: string | null; reason?: string | null }
    }
  }
  /** An asset or guarantee the lender can claim if the borrower does not repay. */
  'facilities.security': {
    states: never
    properties: {
      /** The legal form of the security, such as a pledge, mortgage or guarantee. */ security_type: 'mortgage' | 'charge' | 'pledge' | 'share_pledge' | 'account_pledge' | 'assignment' | 'guarantee'
      /** The assets the security covers. */ description: string
      /** The order in which this security is paid compared with others, such as first ranking. */ ranking: string | null
    }
    links: {
      /** The contract the security supports. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The one facility the security supports. Empty when it supports the whole agreement. */ facility: { to: 'facilities.facility'; many: false }
    }
    actions: {
      add_security: { agreement: RecordId<'facilities.agreement'>; facility?: RecordId<'facilities.facility'> | null; security_type: 'mortgage' | 'charge' | 'pledge' | 'share_pledge' | 'account_pledge' | 'assignment' | 'guarantee'; description: string; ranking?: string | null }
    }
  }
  /** A new margin, committed amount or maturity date that an amendment sets from a given day. */
  'facilities.term_change': {
    states: never
    properties: {
      /** Which term of the agreement changes. */ changed_term: 'margin' | 'commitment' | 'maturity'
      /** The margin from the effective date. 100 basis points are 1%. */ margin_bps: `${number}` | null
      /** The full amount committed under the facility from the effective date, not the difference. */ commitment_amount: `${number}` | null
      /** The currency of the new amount. It has to be the currency of the facility. */ currency: CurrencyCode | null
      /** The day the facility now has to be fully repaid. */ maturity_date: CalendarDay | null
      /** The first day the new value applies. */ effective_date: CalendarDay | null
      /** The last day the new value applies. Empty when the change is permanent. */ end_date: CalendarDay | null
      /** The number of the agreement clause the letter says it changes. */ clause: string | null
    }
    links: {
      /** The letter that makes the change. */ amendment: { to: 'facilities.amendment'; many: false }
      /** The price whose margin changes. */ pricing_term: { to: 'facilities.pricing_term'; many: false }
      /** The facility whose amount or maturity date changes. */ facility: { to: 'facilities.facility'; many: false }
    }
    groups: {
      commitment: { type: 'money'; parts: { amount: 'commitment_amount'; currency: 'currency' } }
    }
    actions: {
      add_term_change: { amendment: RecordId<'facilities.amendment'>; changed_term: 'margin' | 'commitment' | 'maturity'; pricing_term?: RecordId<'facilities.pricing_term'> | null; facility?: RecordId<'facilities.facility'> | null; margin_bps?: `${number}` | null; commitment_amount?: `${number}` | null; currency?: CurrencyCode | null; maturity_date?: CalendarDay | null; effective_date?: CalendarDay | null; end_date?: CalendarDay | null; clause?: string | null }
    }
  }
  /** The exact passage in a document that one recorded value was read from. */
  'facilities.term_evidence': {
    states: never
    properties: {
      /** The field of the linked record that the passage supports, such as the currency of facility A. */ field: string
      /** The value read from the passage. */ value: string
      /** How sure the automatic reading was, from 0 to 100. It is not a human approval. */ confidence: Percent
      /** The exact stored version of the document that contains the passage. */ document_revision: string
      /** The page that contains the passage, counted from 1. */ page: number
      /** The position of the first character of the passage in the page text, counted from 0. */ start_offset: number
      /** The position just after the last character of the passage in the page text. */ end_offset: number
      /** The words of the passage, copied exactly as written. */ quote: string
      /** The document does not state this value. It was worked out from the quoted passage, such as a start date taken from the date of the letter. */ derived: boolean | null
    }
    links: {
      /** The contract the evidence belongs to. */ agreement: { to: 'facilities.agreement'; many: false }
      /** The amendment letter the passage comes from. Empty when it comes from the agreement itself. */ amendment: { to: 'facilities.amendment'; many: false }
      /** The record the value was saved on, such as facility A or the agreement's pricing. */ subject: { to: 'agreement_term'; many: false }
      /** The imported file that contains the passage. */ evidence_source: { to: 'source_material.material'; many: false }
    }
    actions: {
      add_term_evidence: { agreement: RecordId<'facilities.agreement'>; amendment?: RecordId<'facilities.amendment'> | null; subject: RecordId<'agreement_term'>; field: string; value: string; confidence: Percent; document_revision: string; page: number; start_offset: number; end_offset: number; quote: string; derived?: boolean | null; evidence_source?: RecordId<'source_material.material'> | null }
    }
  }
  /** Distribution of a receipt across an obligation's purchase cost, agreed profit, and fees. */
  'financing_servicing.allocation': {
    states: never
    properties: {
      /** Currency of the allocated amounts, matching the receipt and obligation. */ currency: string
      /** Portion of the receipt applied to recover purchase cost or principal. */ purchase_cost_amount: `${number}`
      /** Portion of the receipt applied to collect agreed Murabaha profit. */ profit_amount: `${number}`
      /** Portion of the receipt applied to administrative or contractual fees. */ fee_amount: `${number}` | null
      /** Version of the contractual waterfall or policy that governed this split. */ allocation_policy_version: string
    }
    links: {
      /** The receipt whose cash is distributed by this allocation. */ receipt: { to: 'financing_servicing.receipt'; many: false }
      /** The scheduled obligation reduced by this allocation. */ obligation: { to: 'financing_servicing.obligation'; many: false }
    }
    actions: {
      add_allocation: { receipt: RecordId<'financing_servicing.receipt'>; obligation: RecordId<'financing_servicing.obligation'>; currency: string; purchase_cost_amount: `${number}`; profit_amount: `${number}`; fee_amount?: `${number}` | null; allocation_policy_version: string }
    }
  }
  /** Structured purchase, possession, and sale evidence for an Islamic asset-backed financing contract. */
  'financing_servicing.asset_transaction': {
    states: never
    properties: {
      /** Description of the underlying asset bought and sold in the transaction. */ asset_description: string
      /** Document reference proving the financier purchased the asset. */ purchase_ref: string
      /** Document reference proving the financier took possession before sale. */ possession_ref: string
      /** Document reference proving the Murabaha sale to the beneficiary. */ sale_ref: string
      /** Exact date and time when the financier bought the asset from the supplier. */ purchased_at: Timestamp
      /** Exact date and time when the financier obtained possession of the asset. */ possessed_at: Timestamp
      /** Exact date and time when the financier sold the asset to the beneficiary. */ sold_at: Timestamp
      /** Identifier of this asset transaction in an external system. */ external_ref: string | null
    }
    links: {
      /** The financing contract documented by this asset transaction. */ financing_contract: { to: 'financing_servicing.financing_contract'; many: false }
      /** The organization that sold the underlying asset to the financier. */ supplier: { to: 'directory.organization'; many: false }
      /** The organization coordinating asset acquisition when required. */ facilitator: { to: 'directory.organization'; many: false }
      /** The authorized agency organization executing the asset purchase. */ purchase_agent: { to: 'directory.organization'; many: false }
    }
    actions: {
      record_asset_transaction: { financing_contract: RecordId<'financing_servicing.financing_contract'>; asset_description: string; purchase_ref: string; possession_ref: string; sale_ref: string; purchased_at: Timestamp; possessed_at: Timestamp; sold_at: Timestamp; external_ref?: string | null; supplier?: RecordId<'directory.organization'> | null; facilitator?: RecordId<'directory.organization'> | null; purchase_agent?: RecordId<'directory.organization'> | null }
      ingest_asset_transaction: { financing_contract: RecordId<'financing_servicing.financing_contract'>; asset_description: string; purchase_ref: string; possession_ref: string; sale_ref: string; purchased_at: Timestamp; possessed_at: Timestamp; sold_at: Timestamp; external_ref?: string | null; supplier?: RecordId<'directory.organization'> | null; facilitator?: RecordId<'directory.organization'> | null; purchase_agent?: RecordId<'directory.organization'> | null }
    }
  }
  /** A requested, approved, funded, or ingested financing obligation under a facility, tracking purchase cost, agreed profit, and sale price. */
  'financing_servicing.financing_contract': {
    states: 'requested' | 'approved' | 'rejected' | 'cancelled' | 'funded' | 'repaid'
    properties: {
      /** A short name that distinguishes this financing contract from others. */ title: string
      /** The Islamic financing contract structure used, such as Murabaha. */ financing_form: 'murabaha' | null
      /** Whether this contract was executed directly in a27 or ingested from an external originator. */ origin_mode: 'direct' | 'ingested' | null
      /** The currency of the financing contract, matching its facility. */ currency: CurrencyCode
      /** The asset purchase cost or funded principal under this financing contract. */ purchase_cost: `${number}`
      /** The contracted Murabaha profit agreed between financier and beneficiary in the contract currency. */ agreed_profit: `${number}` | null
      /** The total contractual sale price equal to purchase cost plus agreed profit. */ sale_price: `${number}` | null
      /** Applicable administrative fees disclosed separately from purchase cost and agreed profit. */ administrative_fees: `${number}` | null
      /** The calendar day financing takes effect and starts to count. */ value_date: CalendarDay
      /** The final scheduled maturity date of this financing contract. */ maturity_date: CalendarDay | null
      /** The person who requested this financing contract for independent approval checks. */ requested_by: string | null
      /** The agreement revision in force when the approver accepted this contract. */ approval_revision: string | null
      /** Signed schedule or committee basis when agreed profit differs from the facility pricing term. */ pricing_override_reason: string | null
      /** Identifier of this contract in an external originator or servicing system. */ external_ref: string | null
      /** Name of the external system or tape that supplied this contract. */ source_system: string | null
    }
    links: {
      /** The credit facility under which this financing contract is issued. */ contract_facility: { to: 'facilities.facility'; many: false }
    }
    groups: {
      purchase_cost_money: { type: 'money'; parts: { amount: 'purchase_cost'; currency: 'currency' } }
    }
    actions: {
      request_contract: { title: string; financing_form?: 'murabaha' | null; origin_mode?: 'direct' | 'ingested' | null; currency: CurrencyCode; purchase_cost: `${number}`; agreed_profit?: `${number}` | null; administrative_fees?: `${number}` | null; value_date: CalendarDay; maturity_date?: CalendarDay | null; pricing_override_reason?: string | null; external_ref?: string | null; source_system?: string | null; contract_facility?: RecordId<'facilities.facility'> }
      ingest_contract: { title: string; financing_form?: 'murabaha' | null; origin_mode?: 'direct' | 'ingested' | null; currency: CurrencyCode; purchase_cost: `${number}`; agreed_profit?: `${number}` | null; administrative_fees?: `${number}` | null; value_date: CalendarDay; maturity_date?: CalendarDay | null; pricing_override_reason?: string | null; external_ref?: string | null; source_system?: string | null; contract_facility?: RecordId<'facilities.facility'> }
      approve_contract: Record<string, never>
      reject_contract: Record<string, never>
      cancel_contract: Record<string, never>
      record_funding: Record<string, never>
    }
  }
  /** One scheduled installment or contractual amount due under a financing contract. */
  'financing_servicing.obligation': {
    states: 'scheduled' | 'settled' | 'waived' | 'superseded'
    properties: {
      /** Sequential position of this installment within the payment schedule. */ sequence: number
      /** Contractual calendar day on which this installment is due. */ due_date: CalendarDay
      /** Currency of the obligation, matching its financing contract. */ currency: CurrencyCode
      /** Purchase cost or principal portion scheduled in this installment. */ purchase_cost_due: `${number}`
      /** Agreed Murabaha profit portion scheduled in this installment. */ profit_due: `${number}`
      /** Administrative or contractual fees scheduled in this installment. */ fee_due: `${number}` | null
      /** Total contractual amount due for this installment, derived from purchase cost, profit, and fees. */ total_due: `${number}`
      /** Identifier of this installment in an external servicing schedule. */ external_ref: string | null
    }
    links: {
      /** The financing contract that establishes this obligation. */ financing_contract: { to: 'financing_servicing.financing_contract'; many: false }
    }
    groups: {
      cost_due: { type: 'money'; parts: { amount: 'purchase_cost_due'; currency: 'currency' } }
    }
    actions: {
      add_obligation: { financing_contract: RecordId<'financing_servicing.financing_contract'>; sequence: number; due_date: CalendarDay; currency: CurrencyCode; purchase_cost_due: `${number}`; profit_due: `${number}`; fee_due?: `${number}` | null; external_ref?: string | null }
      settle_obligation: Record<string, never>
      waive_obligation: Record<string, never>
      supersede_obligation: Record<string, never>
    }
  }
  /** A cash payment received against a financing contract, settled and allocated across obligations. */
  'financing_servicing.receipt': {
    states: 'pending' | 'settled' | 'reversed'
    properties: {
      /** Total cash amount received in this payment. */ amount: `${number}`
      /** The currency of the receipt, matching its financing contract. */ currency: CurrencyCode
      /** The calendar day the receipt takes effect. */ value_date: CalendarDay
      /** Bank or servicer reference identifying this receipt. */ external_ref: string | null
      /** External servicer or collection system that reported this receipt. */ source_system: string | null
      /** Reason a settled receipt was reversed. */ reversal_reason: string | null
    }
    links: {
      /** The funded financing contract this receipt applies to. */ financing_contract: { to: 'financing_servicing.financing_contract'; many: false }
      /** Earlier receipt reversed by this adjustment. */ reverses: { to: 'financing_servicing.receipt'; many: false }
    }
    groups: {
      receipt_amount: { type: 'money'; parts: { amount: 'amount'; currency: 'currency' } }
    }
    actions: {
      record_receipt: { financing_contract: RecordId<'financing_servicing.financing_contract'>; amount: `${number}`; currency: CurrencyCode; value_date: CalendarDay; external_ref?: string | null; source_system?: string | null }
      settle_receipt: Record<string, never>
      ingest_settled_receipt: { financing_contract: RecordId<'financing_servicing.financing_contract'>; amount: `${number}`; currency: CurrencyCode; value_date: CalendarDay; external_ref?: string | null; source_system?: string | null }
      reverse_receipt: { reversal_reason?: string | null }
    }
  }
  /** A CMA-regulated financing investment fund holding direct or indirect credit portfolios. */
  'investments.fund': {
    states: 'active' | 'closed'
    properties: {
      /** Registered name of the financing investment fund. */ fund_name: string
      /** Base reporting currency of the fund. */ currency: CurrencyCode
      /** CMA regulatory fund size denominator for concentration limits, distinct from NAV and cash. */ regulatory_fund_size: `${number}`
      /** Date the fund term commences. */ fund_start_date: CalendarDay
      /** Final maturity date of the fund term that direct financings cannot exceed. */ fund_end_date: CalendarDay
      /** Reference to the Shariah governance framework or committee decision covering the fund. */ shariah_governance_ref: string | null
      /** Identifier of the fund in an external fund administration system. */ external_ref: string | null
    }
    links: {}
    groups: {
      regulatory_size: { type: 'money'; parts: { amount: 'regulatory_fund_size'; currency: 'currency' } }
    }
    actions: {
      add_fund: { fund_name: string; currency: CurrencyCode; regulatory_fund_size: `${number}`; fund_start_date: CalendarDay; fund_end_date: CalendarDay; shariah_governance_ref?: string | null; external_ref?: string | null }
      close_fund: Record<string, never>
    }
  }
  /** What a portfolio owns or participates in, distinct from what each beneficiary legally owes. */
  'investments.investment_position': {
    states: 'active' | 'exited'
    properties: {
      /** Short descriptive label for this investment position. */ position_label: string
      /** Whether the fund holds this position via direct financing or indirect portfolio acquisition. */ acquisition_mode: 'direct' | 'indirect'
      /** Date the fund recognized this investment position. */ effective_date: CalendarDay
      /** Currency of the position. */ currency: string
      /** Identifier of this position in an external fund administration system. */ external_ref: string | null
    }
    links: {
      /** The portfolio that holds this investment position. */ portfolio: { to: 'investments.portfolio'; many: false }
      /** The indirect portfolio acquisition through which this position was acquired. */ acquisition: { to: 'investments.portfolio_acquisition'; many: false }
    }
    actions: {
      add_position: { portfolio: RecordId<'investments.portfolio'>; acquisition?: RecordId<'investments.portfolio_acquisition'> | null; position_label: string; acquisition_mode: 'direct' | 'indirect'; effective_date: CalendarDay; currency: string; external_ref?: string | null }
      exit_position: Record<string, never>
    }
  }
  /** A grouping of investment positions managed under one fund strategy. */
  'investments.portfolio': {
    states: never
    properties: {
      /** Short name identifying this portfolio within its fund. */ portfolio_name: string
      /** Whether the portfolio holds direct financings, acquired indirect portfolios, or both. */ strategy: 'direct' | 'indirect' | 'mixed'
      /** Base currency of the portfolio. */ currency: string
      /** Identifier of this portfolio in an external system. */ external_ref: string | null
    }
    links: {
      /** The financing fund that owns this portfolio. */ fund: { to: 'investments.fund'; many: false }
    }
    actions: {
      add_portfolio: { fund: RecordId<'investments.fund'>; portfolio_name: string; strategy: 'direct' | 'indirect' | 'mixed'; currency: string; external_ref?: string | null }
    }
  }
  /** An indirect financing transaction acquiring a portfolio of contracts originated by a SAMA-regulated entity. */
  'investments.portfolio_acquisition': {
    states: never
    properties: {
      /** Date the acquisition agreement was executed. */ acquisition_date: CalendarDay
      /** Economic cut-off date on which rights transfer to the fund. */ effective_date: CalendarDay
      /** Total price paid by the fund to acquire the portfolio. */ purchase_consideration: `${number}`
      /** Currency of the purchase consideration. */ currency: CurrencyCode
      /** Whether the fund has recourse against the originator upon beneficiary default. */ recourse_type: 'non_recourse' | 'limited_recourse' | 'full_recourse'
      /** Reference to SAMA originator eligibility and CMA transfer compliance evidence. */ regulatory_evidence_ref: string
      /** Reference to the Shariah committee review of receivables transfer terms. */ shariah_review_ref: string | null
      /** External deal or tape identifier for this acquisition. */ external_ref: string | null
    }
    links: {
      /** The portfolio into which the acquired contracts are held. */ portfolio: { to: 'investments.portfolio'; many: false }
      /** The SAMA-regulated entity that originated the acquired contracts. */ acquisition_originator: { to: 'directory.organization'; many: false }
      /** The organization continuing to service collections on the acquired contracts. */ acquisition_servicer: { to: 'directory.organization'; many: false }
      /** Signed portfolio transfer or assignment agreement stored in the Library. */ acquisition_source: { to: 'source_material.material'; many: false }
    }
    groups: {
      consideration: { type: 'money'; parts: { amount: 'purchase_consideration'; currency: 'currency' } }
    }
    actions: {
      record_acquisition: { portfolio: RecordId<'investments.portfolio'>; acquisition_date: CalendarDay; effective_date: CalendarDay; purchase_consideration: `${number}`; currency: CurrencyCode; recourse_type: 'non_recourse' | 'limited_recourse' | 'full_recourse'; regulatory_evidence_ref: string; shariah_review_ref?: string | null; external_ref?: string | null; acquisition_originator?: RecordId<'directory.organization'>; acquisition_servicer?: RecordId<'directory.organization'> | null; acquisition_source?: RecordId<'source_material.material'> | null }
    }
  }
  /** Ownership share linking a fund's investment position to an underlying financing contract. */
  'investments.position_right': {
    states: never
    properties: {
      /** Percentage of economic rights held by the investment position in the underlying contract. */ ownership_share_pct: `${number}`
      /** Date the fund's economic right in the contract begins. */ effective_date: CalendarDay
      /** Optional date the fund's right in the contract terminates. */ end_date: CalendarDay | null
      /** Summary of cash-flow, security or voting rights transferred under this participation. */ transferred_rights_note: string | null
    }
    links: {
      /** The fund position holding this economic right. */ position: { to: 'investments.investment_position'; many: false }
      /** The financing contract whose rights are held by this investment position. */ right_contract: { to: 'financing_servicing.financing_contract'; many: false }
    }
    actions: {
      add_position_right: { position: RecordId<'investments.investment_position'>; ownership_share_pct: `${number}`; effective_date: CalendarDay; end_date?: CalendarDay | null; transferred_rights_note?: string | null; right_contract?: RecordId<'financing_servicing.financing_contract'> }
    }
  }
  /** An immutable dated carrying-amount and IFRS 9 expected credit loss snapshot recorded for an investment position. */
  'investments.position_valuation': {
    states: never
    properties: {
      /** The reporting date on which the carrying amount and ECL allowance are measured. */ as_of: CalendarDay
      /** The currency of the carrying amount and ECL allowance, matching the position currency. */ currency: CurrencyCode
      /** Gross carrying amount of the investment position on the valuation date. */ carrying_amount: `${number}`
      /** IFRS 9 expected credit loss allowance deducted against the gross carrying amount. */ ecl_allowance: `${number}`
      /** Credit impairment stage governing 12-month versus lifetime expected credit loss provisioning. */ ifrs9_stage: 'stage_1' | 'stage_2' | 'stage_3'
      /** Accounting measurement basis used for the valuation snapshot. */ valuation_method: 'amortized_cost' | 'fair_value'
      /** Optional rationale or external appraisal reference for this snapshot. */ notes: string | null
    }
    links: {
      /** The investment position valued by this snapshot. */ position: { to: 'investments.investment_position'; many: false }
    }
    groups: {
      carrying_money: { type: 'money'; parts: { amount: 'carrying_amount'; currency: 'currency' } }
    }
    actions: {
      record_valuation: { position: RecordId<'investments.investment_position'>; as_of: CalendarDay; currency: CurrencyCode; carrying_amount: `${number}`; ecl_allowance: `${number}`; ifrs9_stage: 'stage_1' | 'stage_2' | 'stage_3'; valuation_method: 'amortized_cost' | 'fair_value'; notes?: string | null }
    }
  }
  /** A dated move of part of one lender's commitment to another lender in the same facility. */
  'lender_commitments.commitment_transfer': {
    states: never
    properties: {
      /** How much of the commitment moves. */ amount: `${number}`
      /** The currency of the transfer. It is the same as the facility's. */ currency: CurrencyCode
      /** The day the receiving lender takes over the amount. */ effective_date: CalendarDay
    }
    links: {
      /** The commitment that becomes smaller. */ source_commitment: { to: 'lender_commitments.lender_commitment'; many: false }
      /** The commitment that becomes larger. */ target_commitment: { to: 'lender_commitments.lender_commitment'; many: false }
    }
    groups: {
      transferred: { type: 'money'; parts: { amount: 'amount'; currency: 'currency' } }
    }
    actions: {
      transfer_commitment: { source_commitment: RecordId<'lender_commitments.lender_commitment'>; target_commitment: RecordId<'lender_commitments.lender_commitment'>; amount: `${number}`; currency: CurrencyCode; effective_date: CalendarDay }
    }
  }
  /** The share of a facility one lender agreed to fund at the start. Later transfers change the share, not this record. */
  'lender_commitments.lender_commitment': {
    states: never
    properties: {
      /** The money this lender agreed to provide at the start. */ amount: `${number}`
      /** The currency of the commitment. It is the same as the facility's. */ currency: CurrencyCode
      /** The day the commitment begins. All first commitments of a facility share it. */ effective_date: CalendarDay
    }
    links: {
      /** The facility this financier helps to fund. */ commitment_facility: { to: 'facilities.facility'; many: false }
      /** The financier party of the facility's agreement that provides this share. */ commitment_lender: { to: 'facilities.agreement_party'; many: false }
    }
    groups: {
      commitment: { type: 'money'; parts: { amount: 'amount'; currency: 'currency' } }
    }
    actions: {
      add_commitment: { amount: `${number}`; currency: CurrencyCode; effective_date: CalendarDay; commitment_facility?: RecordId<'facilities.facility'>; commitment_lender?: RecordId<'facilities.agreement_party'> }
    }
  }
  /** Something people read, watch or cite, such as a book, a web page or an imported file. */
  'source_material.material': {
    states: never
    properties: {
      /** The name the material is known by in the library. */ title: string
      /** What the material is as a work, such as a book, a report or a lecture. This is separate from its file format. */ source_kind: 'book' | 'book_chapter' | 'paper' | 'report' | 'specification' | 'documentation' | 'legal_source' | 'government_document' | 'article' | 'blog_post' | 'website' | 'webpage' | 'course' | 'lecture' | 'forum_post' | 'social_post' | 'video' | 'podcast_episode' | 'conversation' | 'image' | 'dataset'
      /** How the material reaches its reader, such as print or a digital copy. A stored file's format is its media type. */ medium: 'print' | 'digital' | 'audio' | 'video' | 'live' | 'image' | null
      /** The day a lecture, conversation or other event took place. */ occurred_on: CalendarDay | null
      /** The day the publisher released the material. */ published_on: CalendarDay | null
      /** The published version of the work, such as second edition. */ edition: string | null
      /** The web page where the material can be found. */ source_url: string | null
      /** A code that identifies the published work, such as a DOI or ISBN. Only one material can hold it. */ identifier: string | null
      /** Whether this material is a part, a copy or an excerpt of the material it belongs to. */ relation_to_parent: 'part' | 'copy' | 'excerpt' | null
      /** How the position of an excerpt is counted: by page, chapter, section or time. */ locator_kind: 'page' | 'chapter' | 'section' | 'timestamp' | null
      /** Where the excerpt begins. A time is counted in seconds from the start. */ locator_start: number | null
      /** Where the excerpt finishes, counted in the same way as its beginning. */ locator_end: number | null
      /** The stored version of the imported file. */ file: string | null
      /** The name the file had when it was imported. */ file_name: string | null
      /** The technical type of the file, such as application/pdf. */ media_type: string | null
      /** The size of the file in bytes. */ byte_size: ByteSize | null
      /** A code calculated from the file's content. Two files with the same code are the same document. */ content_fingerprint: string | null
      /** The title stored inside the file. It can differ from the title in the library. */ embedded_title: string | null
      /** The author stored inside the file. Nobody has confirmed it. */ embedded_author: string | null
      /** When the file says it was created. */ embedded_created_at: Timestamp | null
      /** When the file says it was last changed. */ embedded_modified_at: Timestamp | null
      /** How many pages the file contains. */ page_count: number | null
      /** How many sheets the spreadsheet contains. */ sheet_count: number | null
      /** The width of the image in pixels. */ image_width: PixelCount | null
      /** The height of the image in pixels. */ image_height: PixelCount | null
      /** When the photo was taken, as recorded by the camera. */ taken_at: Timestamp | null
    }
    links: {
      /** The larger or original material this one comes from, such as the book of a chapter. */ part_of: { to: 'source_material.material'; many: false }
      /** The shared concepts that say what the material is about. */ classifications: { to: 'classification.concept'; many: true }
      /** The social accounts through which the material was published. */ published_via: { to: 'directory.social_account'; many: true }
    }
    actions: {
      add_material: { title: string; source_kind: 'book' | 'book_chapter' | 'paper' | 'report' | 'specification' | 'documentation' | 'legal_source' | 'government_document' | 'article' | 'blog_post' | 'website' | 'webpage' | 'course' | 'lecture' | 'forum_post' | 'social_post' | 'video' | 'podcast_episode' | 'conversation' | 'image' | 'dataset'; medium?: 'print' | 'digital' | 'audio' | 'video' | 'live' | 'image' | null; occurred_on?: CalendarDay | null; published_on?: CalendarDay | null; edition?: string | null; source_url?: string | null; identifier?: string | null; part_of?: RecordId<'source_material.material'> | null; relation_to_parent?: 'part' | 'copy' | 'excerpt' | null; locator_kind?: 'page' | 'chapter' | 'section' | 'timestamp' | null; locator_start?: number | null; locator_end?: number | null; classifications?: RecordId<'classification.concept'>[] | null }
      import_file: { title: string; source_kind: 'book' | 'book_chapter' | 'paper' | 'report' | 'specification' | 'documentation' | 'legal_source' | 'government_document' | 'article' | 'blog_post' | 'website' | 'webpage' | 'course' | 'lecture' | 'forum_post' | 'social_post' | 'video' | 'podcast_episode' | 'conversation' | 'image' | 'dataset'; medium?: 'print' | 'digital' | 'audio' | 'video' | 'live' | 'image' | null; occurred_on?: CalendarDay | null; published_on?: CalendarDay | null; edition?: string | null; source_url?: string | null; identifier?: string | null; part_of?: RecordId<'source_material.material'> | null; relation_to_parent?: 'part' | 'copy' | 'excerpt' | null; locator_kind?: 'page' | 'chapter' | 'section' | 'timestamp' | null; locator_start?: number | null; locator_end?: number | null; file?: string | null; file_name?: string | null; media_type?: string | null; byte_size?: ByteSize | null; content_fingerprint?: string | null; embedded_title?: string | null; embedded_author?: string | null; embedded_created_at?: Timestamp | null; embedded_modified_at?: Timestamp | null; page_count?: number | null; sheet_count?: number | null; image_width?: PixelCount | null; image_height?: PixelCount | null; taken_at?: Timestamp | null }
      edit_metadata: { title?: string; source_kind?: 'book' | 'book_chapter' | 'paper' | 'report' | 'specification' | 'documentation' | 'legal_source' | 'government_document' | 'article' | 'blog_post' | 'website' | 'webpage' | 'course' | 'lecture' | 'forum_post' | 'social_post' | 'video' | 'podcast_episode' | 'conversation' | 'image' | 'dataset'; medium?: 'print' | 'digital' | 'audio' | 'video' | 'live' | 'image' | null; occurred_on?: CalendarDay | null; published_on?: CalendarDay | null; edition?: string | null; source_url?: string | null; identifier?: string | null; part_of?: RecordId<'source_material.material'> | null; relation_to_parent?: 'part' | 'copy' | 'excerpt' | null; locator_kind?: 'page' | 'chapter' | 'section' | 'timestamp' | null; locator_start?: number | null; locator_end?: number | null; classifications?: RecordId<'classification.concept'>[] | null }
    }
  }
  /** The private keywords one person keeps on one material. Other people cannot see them. */
  'source_material.personal_tags': {
    states: never
    properties: {
      /** The keywords themselves. They are personal and are not shared concepts. */ tags: string[]
    }
    links: {
      /** The material the keywords describe. */ material: { to: 'source_material.material'; many: false }
    }
    actions: {
      add_tags: { material: RecordId<'source_material.material'>; tags?: string[] | null }
      edit_tags: { tags?: string[] | null }
    }
  }
  /** A piece of work to finish. Assigning it to someone gives them no extra access. */
  'tasks.task': {
    states: 'open' | 'closed'
    properties: {
      /** A short name for the work to be done. */ title: string
      /** The member of the workspace expected to finish the task. */ assignee: string | null
      /** The moment after which an open task is overdue. */ due_at: Timestamp | null
    }
    links: {}
    actions: {
      add_task: { title: string; assignee?: string | null; due_at?: Timestamp | null }
      edit_task: { title?: string; assignee?: string | null; due_at?: Timestamp | null }
      complete: Record<string, never>
    }
  }
}

/** Every object and Action the Suites declare, as values code imports. A Suite name is never typed by hand. */
export const suite = {
  accounting: {
    account: {
      object: 'accounting.account',
      aggregate: 'accounting.accounting_book',
      states: [],
      actions: {
        add_account: { object: 'accounting.account', action: 'add_account', from: ["new"], to: [], writes: ["book","account_code","account_name","account_class","normal_balance"], derives: [], follows: [] }
      },
    },
    accounting_book: {
      object: 'accounting.accounting_book',
      aggregate: 'accounting.accounting_book',
      states: [],
      actions: {
        add_book: { object: 'accounting.accounting_book', action: 'add_book', from: ["new"], to: [], writes: ["book_name","currency","accounting_standard","policy_version","external_ref"], derives: [], follows: [] }
      },
    },
    journal_entry: {
      object: 'accounting.journal_entry',
      aggregate: 'accounting.accounting_book',
      states: ["posted","reversed"],
      actions: {
        post_journal: { object: 'accounting.journal_entry', action: 'post_journal', from: ["new"], to: ["posted"], writes: ["book","accounting_date","effective_date","currency","description","policy_version","source_event_ref","approval_ref","external_ref","reverses"], derives: [], follows: [] },
        mark_reversed: { object: 'accounting.journal_entry', action: 'mark_reversed', from: ["posted"], to: ["reversed"], writes: [], derives: [], follows: [] }
      },
    },
    journal_line: {
      object: 'accounting.journal_line',
      aggregate: 'accounting.accounting_book',
      states: [],
      actions: {
        add_line: { object: 'accounting.journal_line', action: 'add_line', from: ["new"], to: [], writes: ["entry","account","side","amount","currency","memo"], derives: [], follows: [] }
      },
    },
  },
  calendar: {
    calendar_event: {
      object: 'calendar.calendar_event',
      aggregate: 'calendar.calendar_event',
      states: ["scheduled","completed","cancelled"],
      actions: {
        schedule: { object: 'calendar.calendar_event', action: 'schedule', from: ["new"], to: ["scheduled"], writes: ["title","scheduled_start","scheduled_end","location","description"], derives: [], follows: [] },
        edit_details: { object: 'calendar.calendar_event', action: 'edit_details', from: ["scheduled"], to: ["scheduled"], writes: ["title","location","description"], derives: [], follows: [] },
        reschedule: { object: 'calendar.calendar_event', action: 'reschedule', from: ["scheduled"], to: ["scheduled"], writes: ["scheduled_start","scheduled_end"], derives: [], follows: [] },
        complete: { object: 'calendar.calendar_event', action: 'complete', from: ["scheduled"], to: ["completed"], writes: [], derives: [], follows: [] },
        cancel: { object: 'calendar.calendar_event', action: 'cancel', from: ["scheduled"], to: ["cancelled"], writes: [], derives: [], follows: [] }
      },
    },
  },
  classification: {
    concept: {
      object: 'classification.concept',
      aggregate: 'classification.concept',
      states: ["active","retired"],
      actions: {
        add_concept: { object: 'classification.concept', action: 'add_concept', from: ["new"], to: ["active"], writes: ["scheme","label_en","label_ar","aliases_en","aliases_ar","definition_en","definition_ar","broader","related"], derives: [], follows: [] },
        edit_concept: { object: 'classification.concept', action: 'edit_concept', from: ["active"], to: ["active"], writes: ["label_en","label_ar","aliases_en","aliases_ar","definition_en","definition_ar","broader","related"], derives: [], follows: [] },
        remove_related: { object: 'classification.concept', action: 'remove_related', from: ["active","retired"], to: [], writes: ["related"], derives: [], follows: [] },
        retire_concept: { object: 'classification.concept', action: 'retire_concept', from: ["active"], to: ["retired"], writes: [], derives: [], follows: [] }
      },
    },
    scheme: {
      object: 'classification.scheme',
      aggregate: 'classification.scheme',
      states: [],
      actions: {
        add_scheme: { object: 'classification.scheme', action: 'add_scheme', from: ["new"], to: [], writes: ["name_en","name_ar"], derives: [], follows: [] },
        edit_scheme: { object: 'classification.scheme', action: 'edit_scheme', from: [], to: [], writes: ["name_en","name_ar"], derives: [], follows: [] }
      },
    },
  },
  contacts: {
    contact: {
      object: 'contacts.contact',
      aggregate: 'contacts.contact',
      states: [],
      actions: {
        add_contact: { object: 'contacts.contact', action: 'add_contact', from: ["new"], to: [], writes: ["party","nickname","personal_relationship","favorite","note"], derives: [], follows: [] },
        edit_contact: { object: 'contacts.contact', action: 'edit_contact', from: [], to: [], writes: ["nickname","personal_relationship","favorite","note"], derives: [], follows: [] }
      },
    },
    contact_point: {
      object: 'contacts.contact_point',
      aggregate: 'contacts.contact_point',
      states: [],
      actions: {
        add_contact_point: { object: 'contacts.contact_point', action: 'add_contact_point', from: ["new"], to: [], writes: ["contact","kind","value","channels"], derives: [], follows: [] },
        edit_contact_point: { object: 'contacts.contact_point', action: 'edit_contact_point', from: [], to: [], writes: ["value","channels"], derives: [], follows: [] }
      },
    },
  },
  covenant_monitoring: {
    compliance_certificate: {
      object: 'covenant_monitoring.compliance_certificate',
      aggregate: 'covenant_monitoring.compliance_certificate',
      states: [],
      actions: {
        add_certificate: { object: 'covenant_monitoring.compliance_certificate', action: 'add_certificate', from: ["new"], to: [], writes: ["period_end","document_revision"], derives: [], follows: [] }
      },
    },
    covenant_test: {
      object: 'covenant_monitoring.covenant_test',
      aggregate: 'covenant_monitoring.covenant_test',
      states: ["open","cleared","reviewed"],
      actions: {
        add_test: { object: 'covenant_monitoring.covenant_test', action: 'add_test', from: ["new"], to: ["open"], writes: ["title","test_date","opening_reason"], derives: [], follows: [] },
        finalize_test: { object: 'covenant_monitoring.covenant_test', action: 'finalize_test', from: ["open"], to: ["open"], writes: ["certificate","observed_ratio","locator","assessment_reason"], derives: ["outcome","provisional"], follows: [] },
        refinalize_test: { object: 'covenant_monitoring.covenant_test', action: 'refinalize_test', from: ["open"], to: ["open"], writes: ["certificate","observed_ratio","locator","assessment_reason"], derives: ["outcome","breached_before"], follows: [] },
        clear_test: { object: 'covenant_monitoring.covenant_test', action: 'clear_test', from: ["open"], to: ["cleared"], writes: [], derives: [], follows: [] },
        record_review: { object: 'covenant_monitoring.covenant_test', action: 'record_review', from: ["open"], to: ["reviewed"], writes: ["reviewer","review_note"], derives: [], follows: [] }
      },
    },
  },
  credit_risk: {
    borrower_limit: {
      object: 'credit_risk.borrower_limit',
      aggregate: 'credit_risk.borrower_limit',
      states: [],
      actions: {
        add_borrower_limit: { object: 'credit_risk.borrower_limit', action: 'add_borrower_limit', from: ["new"], to: [], writes: ["borrower","obligor_group","currency","limit_amount","effective_date","end_date"], derives: [], follows: [] }
      },
    },
    exposure_check: {
      object: 'credit_risk.exposure_check',
      aggregate: 'credit_risk.exposure_check',
      states: [],
      actions: {
        measure_exposure: { object: 'credit_risk.exposure_check', action: 'measure_exposure', from: ["new"], to: [], writes: ["borrower_limit","as_of"], derives: ["outstanding_amount","headroom","outcome"], follows: [] }
      },
    },
    obligor_group: {
      object: 'credit_risk.obligor_group',
      aggregate: 'credit_risk.obligor_group',
      states: [],
      actions: {
        add_obligor_group: { object: 'credit_risk.obligor_group', action: 'add_obligor_group', from: ["new"], to: [], writes: ["group_name","external_ref"], derives: [], follows: [] }
      },
    },
    obligor_group_member: {
      object: 'credit_risk.obligor_group_member',
      aggregate: 'credit_risk.obligor_group',
      states: ["active","removed"],
      actions: {
        add_group_member: { object: 'credit_risk.obligor_group_member', action: 'add_group_member', from: ["new"], to: ["active"], writes: ["obligor_group","organization","relationship_kind"], derives: [], follows: [] },
        remove_group_member: { object: 'credit_risk.obligor_group_member', action: 'remove_group_member', from: ["active"], to: ["removed"], writes: [], derives: [], follows: [] }
      },
    },
  },
  directory: {
    affiliation: {
      object: 'directory.affiliation',
      aggregate: 'directory.affiliation',
      states: [],
      actions: {
        add_affiliation: { object: 'directory.affiliation', action: 'add_affiliation', from: ["new"], to: [], writes: ["individual","institution","job_title","starts_on","ends_on"], derives: [], follows: [] }
      },
    },
    organization: {
      object: 'directory.organization',
      aggregate: 'directory.organization',
      states: [],
      actions: {
        add_organization: { object: 'directory.organization', action: 'add_organization', from: ["new"], to: [], writes: ["display_name","parent"], derives: [], follows: [] },
        edit_organization: { object: 'directory.organization', action: 'edit_organization', from: [], to: [], writes: ["display_name","parent"], derives: [], follows: [] }
      },
    },
    organization_identifier: {
      object: 'directory.organization_identifier',
      aggregate: 'directory.organization_identifier',
      states: [],
      actions: {
        add_organization_identifier: { object: 'directory.organization_identifier', action: 'add_organization_identifier', from: ["new"], to: [], writes: ["organization","scheme","value"], derives: [], follows: [] },
        correct_organization_identifier: { object: 'directory.organization_identifier', action: 'correct_organization_identifier', from: [], to: [], writes: ["scheme","value"], derives: [], follows: [] }
      },
    },
    person: {
      object: 'directory.person',
      aggregate: 'directory.person',
      states: [],
      actions: {
        add_person: { object: 'directory.person', action: 'add_person', from: ["new"], to: [], writes: ["display_name"], derives: [], follows: [] }
      },
    },
    social_account: {
      object: 'directory.social_account',
      aggregate: 'directory.social_account',
      states: [],
      actions: {
        add_social_account: { object: 'directory.social_account', action: 'add_social_account', from: ["new"], to: [], writes: ["platform","external_id","handle","social_profile_url"], derives: [], follows: [] },
        set_owner: { object: 'directory.social_account', action: 'set_owner', from: [], to: [], writes: ["owner"], derives: [], follows: [] },
        edit_social_account: { object: 'directory.social_account', action: 'edit_social_account', from: [], to: [], writes: ["handle","social_profile_url"], derives: [], follows: [] }
      },
    },
  },
  facilities: {
    agreement: {
      object: 'facilities.agreement',
      aggregate: 'facilities.agreement',
      states: ["in_review","ready"],
      actions: {
        add_agreement: { object: 'facilities.agreement', action: 'add_agreement', from: ["new"], to: ["in_review"], writes: ["title","agreement_date","governing_law","document_revision"], derives: [], follows: [] },
        reopen_review: { object: 'facilities.agreement', action: 'reopen_review', from: ["ready"], to: ["in_review"], writes: [], derives: [], follows: [] },
        mark_ready: { object: 'facilities.agreement', action: 'mark_ready', from: ["in_review"], to: ["ready"], writes: [], derives: ["shariah_resolution"], follows: [] }
      },
    },
    agreement_party: {
      object: 'facilities.agreement_party',
      aggregate: 'facilities.agreement',
      states: ["named","withdrawn"],
      actions: {
        add_agreement_party: { object: 'facilities.agreement_party', action: 'add_agreement_party', from: ["new"], to: ["named"], writes: ["agreement","party","role","beneficiary_type"], derives: [], follows: [] },
        correct_agreement_party: { object: 'facilities.agreement_party', action: 'correct_agreement_party', from: ["named"], to: ["named"], writes: ["party","role","beneficiary_type"], derives: [], follows: [] },
        withdraw_agreement_party: { object: 'facilities.agreement_party', action: 'withdraw_agreement_party', from: ["named"], to: ["withdrawn"], writes: [], derives: [], follows: [] }
      },
    },
    amendment: {
      object: 'facilities.amendment',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_amendment: { object: 'facilities.amendment', action: 'add_amendment', from: ["new"], to: [], writes: ["agreement","letter_date","effective_date","end_date","test_dates","clauses","document_revision"], derives: [], follows: [] }
      },
    },
    covenant: {
      object: 'facilities.covenant',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_covenant: { object: 'facilities.covenant', action: 'add_covenant', from: ["new"], to: [], writes: ["agreement","facility","metric","operator","frequency","basis","clause","definition_reference"], derives: [], follows: [] }
      },
    },
    covenant_limit: {
      object: 'facilities.covenant_limit',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_covenant_limit: { object: 'facilities.covenant_limit', action: 'add_covenant_limit', from: ["new"], to: [], writes: ["covenant","amendment","overrides","threshold","currency","effective_date","end_date","test_dates","clause"], derives: [], follows: [] }
      },
    },
    facility: {
      object: 'facilities.facility',
      aggregate: 'facilities.facility',
      states: ["active","cancelled","matured","repaid"],
      actions: {
        add_facility: { object: 'facilities.facility', action: 'add_facility', from: ["new"], to: ["active"], writes: ["agreement","facility_name","draw_structure","financing_form","purpose","commitment_amount","currency","utilisation_date","utilisation_definition","maturity_date","maturity_definition","repayment_profile","repayment_schedule_reference","benchmark"], derives: [], follows: [] },
        cancel_facility: { object: 'facilities.facility', action: 'cancel_facility', from: ["active"], to: ["cancelled"], writes: [], derives: [], follows: [] },
        mature_facility: { object: 'facilities.facility', action: 'mature_facility', from: ["active"], to: ["matured"], writes: ["matured_on"], derives: [], follows: [] },
        mark_facility_repaid: { object: 'facilities.facility', action: 'mark_facility_repaid', from: ["active","matured"], to: ["repaid"], writes: [], derives: [], follows: [] }
      },
    },
    margin_step: {
      object: 'facilities.margin_step',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_margin_step: { object: 'facilities.margin_step', action: 'add_margin_step', from: ["new"], to: [], writes: ["pricing_term","margin_bps","condition"], derives: [], follows: [] }
      },
    },
    pricing_term: {
      object: 'facilities.pricing_term',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_pricing_term: { object: 'facilities.pricing_term', action: 'add_pricing_term', from: ["new"], to: [], writes: ["agreement","facility","rate_type","benchmark","margin_bps"], derives: [], follows: [] },
        apply_reviewed_margin: { object: 'facilities.pricing_term', action: 'apply_reviewed_margin', from: [], to: [], writes: ["margin_bps"], derives: [], follows: ["review_item.resolve_review"] }
      },
    },
    review_item: {
      object: 'facilities.review_item',
      aggregate: 'facilities.agreement',
      states: ["open","closed"],
      actions: {
        add_review_item: { object: 'facilities.review_item', action: 'add_review_item', from: ["new"], to: ["open"], writes: ["title","subject","field","agreement","evidence","issue","found_value"], derives: [], follows: [] },
        flag_contradiction: { object: 'facilities.review_item', action: 'flag_contradiction', from: ["new"], to: ["open"], writes: ["title","agreement","facility","issue","found_value"], derives: [], follows: ["amendment.add_amendment","covenant_limit.add_covenant_limit"] },
        resolve_review: { object: 'facilities.review_item', action: 'resolve_review', from: ["open"], to: ["closed"], writes: ["decision","decided_value","evidence","reviewer","reason"], derives: [], follows: [] }
      },
    },
    security: {
      object: 'facilities.security',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_security: { object: 'facilities.security', action: 'add_security', from: ["new"], to: [], writes: ["agreement","facility","security_type","description","ranking"], derives: [], follows: [] }
      },
    },
    term_change: {
      object: 'facilities.term_change',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_term_change: { object: 'facilities.term_change', action: 'add_term_change', from: ["new"], to: [], writes: ["amendment","changed_term","pricing_term","facility","margin_bps","commitment_amount","currency","maturity_date","effective_date","end_date","clause"], derives: [], follows: [] },
        correct_changed_margin: { object: 'facilities.term_change', action: 'correct_changed_margin', from: [], to: [], writes: ["margin_bps"], derives: [], follows: ["review_item.resolve_review"] }
      },
    },
    term_evidence: {
      object: 'facilities.term_evidence',
      aggregate: 'facilities.agreement',
      states: [],
      actions: {
        add_term_evidence: { object: 'facilities.term_evidence', action: 'add_term_evidence', from: ["new"], to: [], writes: ["agreement","amendment","subject","field","value","confidence","document_revision","page","start_offset","end_offset","quote","derived"], derives: [], follows: [] }
      },
    },
  },
  financing_servicing: {
    allocation: {
      object: 'financing_servicing.allocation',
      aggregate: 'financing_servicing.financing_contract',
      states: [],
      actions: {
        add_allocation: { object: 'financing_servicing.allocation', action: 'add_allocation', from: ["new"], to: [], writes: ["receipt","obligation","currency","purchase_cost_amount","profit_amount","fee_amount","allocation_policy_version"], derives: [], follows: [] }
      },
    },
    asset_transaction: {
      object: 'financing_servicing.asset_transaction',
      aggregate: 'financing_servicing.financing_contract',
      states: [],
      actions: {
        record_asset_transaction: { object: 'financing_servicing.asset_transaction', action: 'record_asset_transaction', from: ["new"], to: [], writes: ["financing_contract","asset_description","purchase_ref","possession_ref","sale_ref","purchased_at","possessed_at","sold_at","external_ref"], derives: [], follows: [] },
        ingest_asset_transaction: { object: 'financing_servicing.asset_transaction', action: 'ingest_asset_transaction', from: ["new"], to: [], writes: ["financing_contract","asset_description","purchase_ref","possession_ref","sale_ref","purchased_at","possessed_at","sold_at","external_ref"], derives: [], follows: [] }
      },
    },
    financing_contract: {
      object: 'financing_servicing.financing_contract',
      aggregate: 'financing_servicing.financing_contract',
      states: ["requested","approved","rejected","cancelled","funded","repaid"],
      actions: {
        request_contract: { object: 'financing_servicing.financing_contract', action: 'request_contract', from: ["new"], to: ["requested"], writes: ["title","financing_form","origin_mode","currency","purchase_cost","agreed_profit","administrative_fees","value_date","maturity_date","pricing_override_reason","external_ref","source_system"], derives: ["requested_by","sale_price"], follows: [] },
        ingest_contract: { object: 'financing_servicing.financing_contract', action: 'ingest_contract', from: ["new"], to: ["funded"], writes: ["title","financing_form","origin_mode","currency","purchase_cost","agreed_profit","administrative_fees","value_date","maturity_date","pricing_override_reason","external_ref","source_system"], derives: ["sale_price"], follows: [] },
        approve_contract: { object: 'financing_servicing.financing_contract', action: 'approve_contract', from: ["requested"], to: ["approved"], writes: [], derives: ["approval_revision"], follows: [] },
        reject_contract: { object: 'financing_servicing.financing_contract', action: 'reject_contract', from: ["requested"], to: ["rejected"], writes: [], derives: [], follows: [] },
        cancel_contract: { object: 'financing_servicing.financing_contract', action: 'cancel_contract', from: ["approved"], to: ["cancelled"], writes: [], derives: [], follows: [] },
        record_funding: { object: 'financing_servicing.financing_contract', action: 'record_funding', from: ["approved"], to: ["funded"], writes: [], derives: [], follows: [] },
        close_contract: { object: 'financing_servicing.financing_contract', action: 'close_contract', from: ["funded"], to: ["repaid"], writes: [], derives: [], follows: ["receipt.settle_receipt"] }
      },
    },
    obligation: {
      object: 'financing_servicing.obligation',
      aggregate: 'financing_servicing.financing_contract',
      states: ["scheduled","settled","waived","superseded"],
      actions: {
        add_obligation: { object: 'financing_servicing.obligation', action: 'add_obligation', from: ["new"], to: ["scheduled"], writes: ["financing_contract","sequence","due_date","currency","purchase_cost_due","profit_due","fee_due","external_ref"], derives: ["total_due"], follows: [] },
        settle_obligation: { object: 'financing_servicing.obligation', action: 'settle_obligation', from: ["scheduled"], to: ["settled"], writes: [], derives: [], follows: [] },
        waive_obligation: { object: 'financing_servicing.obligation', action: 'waive_obligation', from: ["scheduled"], to: ["waived"], writes: [], derives: [], follows: [] },
        supersede_obligation: { object: 'financing_servicing.obligation', action: 'supersede_obligation', from: ["scheduled"], to: ["superseded"], writes: [], derives: [], follows: [] }
      },
    },
    receipt: {
      object: 'financing_servicing.receipt',
      aggregate: 'financing_servicing.financing_contract',
      states: ["pending","settled","reversed"],
      actions: {
        record_receipt: { object: 'financing_servicing.receipt', action: 'record_receipt', from: ["new"], to: ["pending"], writes: ["financing_contract","amount","currency","value_date","external_ref","source_system"], derives: [], follows: [] },
        settle_receipt: { object: 'financing_servicing.receipt', action: 'settle_receipt', from: ["pending"], to: ["settled"], writes: [], derives: [], follows: [] },
        ingest_settled_receipt: { object: 'financing_servicing.receipt', action: 'ingest_settled_receipt', from: ["new"], to: ["settled"], writes: ["financing_contract","amount","currency","value_date","external_ref","source_system"], derives: [], follows: [] },
        reverse_receipt: { object: 'financing_servicing.receipt', action: 'reverse_receipt', from: ["settled"], to: ["reversed"], writes: ["reversal_reason"], derives: [], follows: [] }
      },
    },
  },
  investments: {
    fund: {
      object: 'investments.fund',
      aggregate: 'investments.fund',
      states: ["active","closed"],
      actions: {
        add_fund: { object: 'investments.fund', action: 'add_fund', from: ["new"], to: ["active"], writes: ["fund_name","currency","regulatory_fund_size","fund_start_date","fund_end_date","shariah_governance_ref","external_ref"], derives: [], follows: [] },
        close_fund: { object: 'investments.fund', action: 'close_fund', from: ["active"], to: ["closed"], writes: [], derives: [], follows: [] }
      },
    },
    investment_position: {
      object: 'investments.investment_position',
      aggregate: 'investments.fund',
      states: ["active","exited"],
      actions: {
        add_position: { object: 'investments.investment_position', action: 'add_position', from: ["new"], to: ["active"], writes: ["portfolio","acquisition","position_label","acquisition_mode","effective_date","currency","external_ref"], derives: [], follows: [] },
        exit_position: { object: 'investments.investment_position', action: 'exit_position', from: ["active"], to: ["exited"], writes: [], derives: [], follows: [] }
      },
    },
    portfolio: {
      object: 'investments.portfolio',
      aggregate: 'investments.fund',
      states: [],
      actions: {
        add_portfolio: { object: 'investments.portfolio', action: 'add_portfolio', from: ["new"], to: [], writes: ["fund","portfolio_name","strategy","currency","external_ref"], derives: [], follows: [] }
      },
    },
    portfolio_acquisition: {
      object: 'investments.portfolio_acquisition',
      aggregate: 'investments.fund',
      states: [],
      actions: {
        record_acquisition: { object: 'investments.portfolio_acquisition', action: 'record_acquisition', from: ["new"], to: [], writes: ["portfolio","acquisition_date","effective_date","purchase_consideration","currency","recourse_type","regulatory_evidence_ref","shariah_review_ref","external_ref"], derives: [], follows: [] }
      },
    },
    position_right: {
      object: 'investments.position_right',
      aggregate: 'investments.fund',
      states: [],
      actions: {
        add_position_right: { object: 'investments.position_right', action: 'add_position_right', from: ["new"], to: [], writes: ["position","ownership_share_pct","effective_date","end_date","transferred_rights_note"], derives: [], follows: [] }
      },
    },
    position_valuation: {
      object: 'investments.position_valuation',
      aggregate: 'investments.fund',
      states: [],
      actions: {
        record_valuation: { object: 'investments.position_valuation', action: 'record_valuation', from: ["new"], to: [], writes: ["position","as_of","currency","carrying_amount","ecl_allowance","ifrs9_stage","valuation_method","notes"], derives: [], follows: [] }
      },
    },
  },
  lender_commitments: {
    commitment_transfer: {
      object: 'lender_commitments.commitment_transfer',
      aggregate: 'lender_commitments.lender_commitment',
      states: [],
      actions: {
        transfer_commitment: { object: 'lender_commitments.commitment_transfer', action: 'transfer_commitment', from: ["new"], to: [], writes: ["source_commitment","target_commitment","amount","currency","effective_date"], derives: [], follows: [] }
      },
    },
    lender_commitment: {
      object: 'lender_commitments.lender_commitment',
      aggregate: 'lender_commitments.lender_commitment',
      states: [],
      actions: {
        add_commitment: { object: 'lender_commitments.lender_commitment', action: 'add_commitment', from: ["new"], to: [], writes: ["amount","currency","effective_date"], derives: [], follows: [] }
      },
    },
  },
  source_material: {
    material: {
      object: 'source_material.material',
      aggregate: 'source_material.material',
      states: [],
      actions: {
        add_material: { object: 'source_material.material', action: 'add_material', from: ["new"], to: [], writes: ["title","source_kind","medium","occurred_on","published_on","edition","source_url","identifier","part_of","relation_to_parent","locator_kind","locator_start","locator_end"], derives: [], follows: [] },
        import_file: { object: 'source_material.material', action: 'import_file', from: ["new"], to: [], writes: ["title","source_kind","medium","occurred_on","published_on","edition","source_url","identifier","part_of","relation_to_parent","locator_kind","locator_start","locator_end","file","file_name","media_type","byte_size","content_fingerprint","embedded_title","embedded_author","embedded_created_at","embedded_modified_at","page_count","sheet_count","image_width","image_height","taken_at"], derives: [], follows: [] },
        edit_metadata: { object: 'source_material.material', action: 'edit_metadata', from: [], to: [], writes: ["title","source_kind","medium","occurred_on","published_on","edition","source_url","identifier","part_of","relation_to_parent","locator_kind","locator_start","locator_end"], derives: [], follows: [] }
      },
    },
    personal_tags: {
      object: 'source_material.personal_tags',
      aggregate: 'source_material.personal_tags',
      states: [],
      actions: {
        add_tags: { object: 'source_material.personal_tags', action: 'add_tags', from: ["new"], to: [], writes: ["material","tags"], derives: [], follows: [] },
        edit_tags: { object: 'source_material.personal_tags', action: 'edit_tags', from: [], to: [], writes: ["tags"], derives: [], follows: [] }
      },
    },
  },
  tasks: {
    task: {
      object: 'tasks.task',
      aggregate: 'tasks.task',
      states: ["open","closed"],
      actions: {
        add_task: { object: 'tasks.task', action: 'add_task', from: ["new"], to: ["open"], writes: ["title","assignee","due_at"], derives: [], follows: [] },
        edit_task: { object: 'tasks.task', action: 'edit_task', from: ["open"], to: ["open"], writes: ["title","assignee","due_at"], derives: [], follows: [] },
        complete: { object: 'tasks.task', action: 'complete', from: ["open"], to: ["closed"], writes: [], derives: [], follows: [] }
      },
    },
  },
} as const
