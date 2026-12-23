/**
 * @module
 * Implements the help CLI command that logs all commands registered on the invoker.
 */

import type { CliCommand, Logger } from "@a27/core";
import type { CliInvoker } from "./invoker.js";

/**
 * SimpleCommand (GoF Command pattern): logs all registered CLI commands through the injected logger.
 */
export class HelpCommand implements CliCommand {
  public readonly name = "help";
  public readonly description = "Show all available A27 CLI commands";
  public readonly usage = "help";

  constructor(
    private readonly invoker: CliInvoker,
    private readonly logger: Logger,
  ) {}

  public execute(): void {
    const lines = ["A27 CLI — Available Commands:"];
    for (const cmd of this.invoker.listCommands()) {
      lines.push(`  ${cmd.name.padEnd(20)} ${cmd.description}`);
      lines.push(`  ${"".padEnd(20)} Usage: pnpm cli ${cmd.usage}`);
    }
    this.logger.info(lines.join("\n"));
  }
}
