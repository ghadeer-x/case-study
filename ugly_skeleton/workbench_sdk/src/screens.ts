/**
 * How an application lays out its records. Layout is presentation, not ontology: a Suite declares what exists, and the area
 * that owns the records decides how the host shows them.
 * Rules:
 * - An application without a screen shows one table for each object it can read, with every field in declared order.
 * - Activation refuses a release in which a section names an object, field, state or choice that does not exist.
 * - A section appears only when every field it filters on is visible, so its records are never shown unfiltered.
 * @module
 */
import type { Value, WorkView } from '@a27/ontology-sdk'

export type ScreenText = Readonly<{ en: string; ar: string }>

export type ScreenSection<ObjectKey extends string = string> = Readonly<{
  /** Unique within its application. It addresses the section on a Page. */ key: string
  label: ScreenText
  object: ObjectKey
  layout: 'table' | 'list' | 'calendar'
  /** Field paths in order, through links by name, such as `party.display_name`. */ columns?: readonly string[]
  /** Records whose field equals the value, or one of the values. */ filter?: Readonly<Record<string, Value | readonly Value[]>>
  /** The date fields a calendar places each record by. */ start?: string; end?: string
  /** A personal work list. It shows the caller's own items, so it takes no columns, report or actions. */ work?: WorkView
  /** The key of a report the area calculates in place of stored rows. Its columns are the report's. */ report?: string
  /** Offer each record's Actions, and new records, from the table. */ actions?: boolean
}>

export type Screen<ObjectKey extends string = string> = Readonly<{
  /** The Suite and application, such as `core.my_work`. */ application: string
  sections: readonly ScreenSection<ObjectKey>[]
}>
