/**
 * The command palette's family of the shared Command. The owning area supplies the message key and validates its
 * active target.
 * @module
 */
import type {Command} from '../command/command.js'
import type {CommandInvocation, ContextFrame} from '../primitives/command_context.js'

/** A snapshot and an owner-side guard for one palette opening. */
export type ContextContribution = Readonly<{
  frames:readonly ContextFrame[]
  current:()=>boolean
}>

export type CommandResult = 'applied' | 'no_change' | 'unavailable' | 'review_required' | 'failed'

/** What the palette lists for one command. It never exposes the command itself. */
export type PaletteEntry = Readonly<{
  id: string
  label: string
  group: string
  scope: string
  aliases?: readonly string[]
  token: symbol
  subjectKind?: string
}>

/** One palette command: its words and place, whether it applies to the target, and what it does. */
export interface PaletteCommand extends Command<CommandInvocation | undefined,
  void | boolean | CommandResult | Promise<void | boolean | CommandResult>> {
  id: string
  label: string
  group: string
  scope?: string
  aliases?: readonly string[]
  subjectKind?: string
}

export type Dispose = () => void
