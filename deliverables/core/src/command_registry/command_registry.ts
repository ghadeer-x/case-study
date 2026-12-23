/** A client session lists immutable command descriptions and dispatches through a private handler table. @module */
import type {PaletteEntry,PaletteCommand,CommandResult,Dispose} from './command.js'
import type {CommandInvocation} from '../primitives/command_context.js'
import {CommandDispatcher} from './command_dispatcher.js'

export class CommandRegistry {
  readonly #commands = new Map<string, PaletteEntry>()
  readonly #aliases = new Map<string, string>()
  readonly #listeners = new Set<() => void>()
  readonly #dispatcher = new CommandDispatcher()

  subscribe(listener: () => void): Dispose {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  #publish() {
    for (const refresh of this.#listeners) refresh()
  }

  register(entry: PaletteCommand): Dispose {
    const {id, label, group, scope = 'global', subjectKind, aliases = []} = entry
    const identifiers = new Set<string>()
    for (const key of [id, ...aliases]) {
      if (!key || identifiers.has(key) || this.get(key)) throw new Error('Duplicate or missing command ID ' + key)
      identifiers.add(key)
    }
    const token = Symbol(id)
    const detach = this.#dispatcher.attach(token,entry)
    this.#commands.set(id, Object.freeze({id, label, group, scope, token, subjectKind, aliases:Object.freeze([...aliases])}))
    for (const key of aliases) this.#aliases.set(key, id)
    this.#publish()
    return () => {
      if (this.#commands.get(id)?.token !== token) return
      this.#commands.delete(id)
      for (const key of aliases) this.#aliases.delete(key)
      detach()
      this.#publish()
    }
  }

  get(id: string) {
    return this.#commands.get(this.#aliases.get(id) ?? id)
  }

  /** A subject action is available only with an explicit matching target. */
  list(subjectKind?:string) {
    return Array.from(this.#commands.values()).filter(command => command.subjectKind === subjectKind)
  }

  enabled(id: string, input?:CommandInvocation) {
    const command = this.get(id)
    return !!command && this.#dispatcher.enabled(command.token,input)
  }

  invoke(id: string, token: symbol, input?:CommandInvocation): CommandResult | Promise<CommandResult> {
    if (this.get(id)?.token !== token) return 'unavailable'
    return this.#dispatcher.invoke(token,input)
  }

  run(id: string): boolean {
    const command = this.get(id)
    if (!command) return false
    const outcome = this.invoke(command.id,command.token)
    return outcome !== 'unavailable' && outcome !== 'failed'
  }
}
