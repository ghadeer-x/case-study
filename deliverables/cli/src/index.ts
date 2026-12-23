/**
 * @module
 * Generic CLI invoker and plugin host. Domain/vertical command plugins are injected by callers
 * or lazily loaded at the CLI entrypoint so `@a27/cli` carries zero static vertical coupling.
 */

import { pathToFileURL } from "node:url";
import { consoleLogger, type CliCommand, type Logger } from "@a27/core";
import { HelpCommand } from "./help_command.js";
import { CliInvoker } from "./invoker.js";

export { HelpCommand } from "./help_command.js";
export { CliInvoker } from "./invoker.js";

/** A command-plugin factory registered onto the CLI invoker with a scoped logger. */
export type CliPlugin = (logger: Logger) => readonly CliCommand[];

/**
 * Build a generic A27 CLI Invoker with HelpCommand plus any caller-supplied command plugins.
 */
export function createCliInvoker(
  logger: Logger = consoleLogger(["a27", "cli"]),
  plugins: readonly CliPlugin[] = [],
): CliInvoker {
  const invoker = new CliInvoker();
  invoker.register(new HelpCommand(invoker, logger));
  for (const plugin of plugins) {
    invoker.registerAll([...plugin(logger)]);
  }
  return invoker;
}

const rootLogger = consoleLogger(["a27", "cli"]);

async function loadWorkspacePlugins(): Promise<readonly CliPlugin[]> {
  const { createDefaultEvalService, createEvalCommands } = await import("@a27/eval");
  return [(logger) => createEvalCommands(createDefaultEvalService(), logger.child("eval"))];
}

async function main(): Promise<void> {
  const [commandName, ...args] = process.argv.slice(2);
  const plugins = await loadWorkspacePlugins();
  const invoker = createCliInvoker(rootLogger, plugins);
  await invoker.dispatch(commandName, args);
}

const isEntrypoint = Boolean(process.argv[1]) && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isEntrypoint) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    // Use `reason` rather than `error` so DEV-STD-004 log scrubbing preserves the scrubbed failure text.
    rootLogger.error("Command execution failed: {reason}", { reason: message });
    process.exit(1);
  });
}
