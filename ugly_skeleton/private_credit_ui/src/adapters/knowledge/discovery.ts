/** Translate the reader's installed Private Credit capabilities into search choices and exact answers. @module */
import type { ApplicationInfo, FactAnswer, SuiteObjects } from '@a27/ontology-sdk/objects'
import type { Objects } from '../../objects'
import type { Locale } from '@a27/ontology-sdk'
import type { Citation, SearchScope, StructuredResult } from '@a27/workbench-sdk'
import { isCurrencyCode, isDecimal, validDay } from '@a27/ontology-sdk/values'
import { borrowerRank } from '@a27/private-credit'
import * as m from '../../paraglide/messages.js'

const dated = {
  balance: { object: 'financing_servicing.financing_contract', fact: 'balance_on_date' },
  limit: { object: 'facilities.covenant', fact: 'limit_on_date' },
  commitment_on_date: { object: 'facilities.facility', fact: 'commitment_on_date' },
  maturity_on_date: { object: 'facilities.facility', fact: 'maturity_on_date' },
  margin_on_date: { object: 'facilities.pricing_term', fact: 'margin_on_date' },
} as const satisfies Record<string, { object: keyof SuiteObjects; fact: string }>

export type CreditRequest = { installationId: string; locale: Locale } & (
  | { kind: 'borrower'; name: string }
  | { kind: 'agreements'; borrowerId: string }
  | { kind: 'commitment'; currency: string; max: string }
  | { kind: 'maturity'; from: string; to: string }
  | { kind: keyof typeof dated; id: string; on: string }
)

export function creditScopes(app:ApplicationInfo, locale:Locale, lookup:(request:CreditRequest)=>Promise<StructuredResult>):SearchScope[] {
  const choices:SearchScope[] = []
  const base = {installationId:app.installationId,locale}
  const key = (kind:CreditRequest['kind']) => app.installationId + '/' + kind
  const type = (name:string) => app.objects.find(item => item.object === name)
  const fields = type('facilities.facility')?.properties.map(field => field.name)
  if (type('facilities.agreement_party')?.links.some(link => link.name === 'party') &&
      app.interfaces.some(item => item.name === 'party')) {
    choices.push({app, key:key('borrower'), form:'text', label:m.private_credit__find__borrower({},{locale}),
      run:name=>lookup({...base,kind:'borrower',name}),
      relatedLabel:m.private_credit__find__agreements({},{locale}),
      related:borrowerId=>lookup({...base,kind:'agreements',borrowerId})})
  }
  if (fields?.includes('commitment_amount') && fields.includes('currency')) {
    choices.push({app, key:key('commitment'), form:'amount', label:m.private_credit__find__commitment({},{locale}),
      run:(currency,max)=>lookup({...base,kind:'commitment',currency,max})})
  }
  if (fields?.includes('maturity_date')) {
    choices.push({app, key:key('maturity'), form:'range', label:m.private_credit__find__maturity({},{locale}),
      run:(from,to)=>lookup({...base,kind:'maturity',from,to})})
  }
  for (const kind of Object.keys(dated) as (keyof typeof dated)[]) {
    const {object,fact} = dated[kind]
    const offered = type(object)?.facts.find(item => item.name === fact)
    if (!offered || offered.scope === 'collection' || offered.inputs.length !== 1 ||
        offered.inputs[0].name !== 'on' || offered.inputs[0].type !== 'date') continue
    choices.push({app, key:key(kind), form:'date', object, label:offered.label,
      run:(id,on)=>lookup({...base,kind,id,on})})
  }
  return choices
}

type Answer = Extract<FactAnswer,{answered:true}>

function citationOf({evidence}:Answer):Citation | undefined {
  const citations = evidence.filter(row => row.object === 'facilities.term_evidence')
  if (citations.length !== 1) return
  const {document_revision:revision,page,start_offset:start,end_offset:end,quote} = citations[0].values
  if (typeof revision === 'string' && typeof page === 'number' && typeof start === 'number' &&
      typeof end === 'number' && typeof quote === 'string') return {revision,page,start,end,quote}
}

const comparison:Record<string,string> = {lt:'<',lte:'≤',gt:'>',gte:'≥'}
function display(kind:keyof typeof dated, {values}:Answer, locale:Locale) {
  switch (kind) {
    case 'balance': return values.currency + ' ' + values.amount
    case 'limit': return [comparison[String(values.operator)], values.currency, values.threshold].filter(Boolean).join(' ')
    case 'commitment_on_date': return values.currency + ' ' + values.commitment_amount
    case 'maturity_on_date': return String(values.maturity_date)
    case 'margin_on_date': return m.private_credit__find__basisPoints({value:String(values.margin_bps)},{locale})
  }
}

type Match = { id: string; object: string; title: string; detail?: string }
const records = (records: Match[]): StructuredResult => ({ ok: true, value: { kind: 'records', records } })

const invalid = { ok: false, error: 'invalid' } as const

export async function creditLookup(objects: Objects, request: CreditRequest): Promise<StructuredResult> {
  const { installationId, locale } = request
  const scope = { installationId, locale }
  switch (request.kind) {
    case 'borrower': {
      const name = request.name.trim()
      if (!name) return invalid
      // A Directory entry alone says nothing about whether someone is a beneficiary.
      const roles = await objects.find({ ...scope, object: 'facilities.agreement_party', where: { role: 'beneficiary' } })
      if (!roles.ok) return roles
      const ids = new Set(roles.value.objects.flatMap(({ links, state }) => links.party && state !== 'withdrawn' ? [links.party] : []))
      if (!ids.size) return records([])
      const parties = await objects.find({ ...scope, object: 'party', where: { id: [...ids] } })
      if (!parties.ok) return parties
      const matches = parties.value.objects.flatMap(({ id, object, values }) => {
        const title = values.display_name
        if (!title) return []
        const rank = borrowerRank(name, title)
        return rank === undefined ? [] : [{ rank, record: { id, object, title } }]
      }).sort((a, b) => a.rank - b.rank || a.record.title.localeCompare(b.record.title, locale))
      return records(matches.map(item => item.record))
    }
    case 'agreements': {
      if (!request.borrowerId.trim()) return invalid
      const roles = await objects.find({ ...scope, object: 'facilities.agreement_party',
        where: { role: 'beneficiary', party: request.borrowerId } })
      if (!roles.ok) return roles
      const ids = [...new Set(roles.value.objects.flatMap(({ links, state }) =>
        links.agreement && state !== 'withdrawn' ? [links.agreement] : []))]
      if (!ids.length) return records([])
      const result = await objects.find({ ...scope, object: 'facilities.agreement', where: { id: ids },
        order: { by: 'title' } })
      return result.ok ? records(result.value.objects.map(({ id, object, title }) => ({ id, object, title }))) : result
    }
    case 'commitment': {
      const currency = request.currency.trim().toUpperCase()
      const { max } = request
      if (!isCurrencyCode(currency) || !isDecimal(max) || max.startsWith('-')) return invalid
      const result = await objects.find({ ...scope, object: 'facilities.facility',
        where: { currency, commitment_amount: { to: max } }, order: { by: 'commitment_amount' } })
      if (!result.ok) return result
      return records(result.value.objects.flatMap(({ id, object, title, values }) =>
        values.currency && values.commitment_amount
          ? [{ id, object, title, detail: values.currency + ' ' + values.commitment_amount }] : []))
    }
    case 'maturity': {
      const { from, to } = request
      if (!validDay(from) || !validDay(to) || from > to) return invalid
      const result = await objects.find({ ...scope, object: 'facilities.facility',
        where: { maturity_date: { from, to } }, order: { by: 'maturity_date' } })
      if (!result.ok) return result
      return records(result.value.objects.flatMap(({ id, object, title, values }) =>
        values.maturity_date ? [{ id, object, title, detail: values.maturity_date }] : []))
    }
    default: {
      if (!Object.hasOwn(dated,request.kind)) return {ok:false,error:'unsupported'}
      const result = await objects.ask({ ...scope, ...dated[request.kind], id:request.id, inputs:{on:request.on} })
      if (!result.ok) return result
      const answer = result.value
      if (!answer.answered) return {ok:true,value:{kind:'fact',answer,display:answer.reason.label,support:[]}}
      const support = answer.evidence.filter(row=>row.object!=='facilities.term_evidence').map(row=>row.title)
      return {ok:true,value:{kind:'fact',answer,display:display(request.kind,answer,locale),support,citation:citationOf(answer)}}
    }
  }
}
