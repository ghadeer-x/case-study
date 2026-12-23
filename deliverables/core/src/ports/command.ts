/**
 * @module
 * The CLI's family of the shared Command: what the help lists for each command.
 */
import type { Command } from "../command/command.js";

/**
 * Any workspace package (@a27/eval, future @a27/extractor, etc.) can export concrete CLI commands and register them
 * onto @a27/cli's invoker.
 */
export interface CliCommand extends Command<string[], Promise<void> | void> {
  readonly name: string;
  readonly description: string;
  readonly usage: string;
}
