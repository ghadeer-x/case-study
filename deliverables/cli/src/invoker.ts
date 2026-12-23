/**
 * @module
 * Implements the command pattern invoker that registers and dispatches CLI commands with optional lifecycle hooks.
 */

import type { CliCommand } from "@a27/core";
import type { Command } from "@a27/core/command";

/**
 * Invoker (GoF Command pattern).
 * Decoupled from all concrete commands and receivers: any workspace package
 * (@a27/eval, future @a27/extractor, etc.) can register CliCommand instances here.
 */
export class CliInvoker {
  private readonly commands = new Map<string, CliCommand>();
  private onStart?: Command;
  private onFinish?: Command;

  public setOnStart(command: Command): void {
    this.onStart = command;
  }

  public setOnFinish(command: Command): void {
    this.onFinish = command;
  }

  public register(command: CliCommand): this {
    if (this.commands.has(command.name)) {
      throw new Error(`Command already registered: ${command.name}`);
    }
    this.commands.set(command.name, command);
    return this;
  }

  public registerAll(commands: CliCommand[]): this {
    for (const cmd of commands) {
      this.register(cmd);
    }
    return this;
  }

  public listCommands(): CliCommand[] {
    return Array.from(this.commands.values()).toSorted((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  public async dispatch(commandName: string | undefined, args: string[]): Promise<void> {
    const resolvedName = commandName ?? "help";
    const command = this.commands.get(resolvedName);

    if (!command) {
      throw new Error(
        `Unknown command "${resolvedName}". Run "pnpm cli help" to see available commands.`,
      );
    }

    if (command.canExecute && !command.canExecute(args)) {
      throw new Error(`Command "${resolvedName}" cannot execute with the provided arguments.`);
    }

    await this.onStart?.execute();

    await command.execute(args);

    await this.onFinish?.execute();
  }
}
