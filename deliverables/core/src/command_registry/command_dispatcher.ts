/** The palette's invoker: it asks a command whether it applies, then runs it. An old result cannot target a replacement. @module */
import type {PaletteCommand, CommandResult} from './command.js'

import type {CommandInvocation} from '../primitives/command_context.js'

function outcome(value: void | boolean | CommandResult): CommandResult {
  if (value === false) return 'unavailable'
  return typeof value === 'string' ? value : 'applied'
}

export class CommandDispatcher {
  readonly #handlers = new Map<symbol, Pick<PaletteCommand, 'canExecute' | 'execute' | 'subjectKind'>>()

  attach(token: symbol, {canExecute,execute,subjectKind}: PaletteCommand) {
    this.#handlers.set(token, {canExecute,execute,subjectKind})
    return () => this.#handlers.delete(token)
  }

  enabled(token: symbol, input?:CommandInvocation) {
    const entry = this.#handlers.get(token)
    if (!entry || entry.subjectKind !== input?.target.kind || (input && !input.target.id)) return false
    return entry.canExecute?.(input) ?? true
  }

  invoke(token: symbol, input?:CommandInvocation): CommandResult | Promise<CommandResult> {
    const entry = this.#handlers.get(token)
    try {
      if (!entry || !this.enabled(token,input)) return 'unavailable'
      const result = entry.execute(input)
      if (result instanceof Promise) return result.then(outcome, () => 'failed')
      return outcome(result)
    } catch {
      return 'failed'
    }
  }
}
