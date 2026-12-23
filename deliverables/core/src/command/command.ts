/**
 * The Command pattern, once for the whole codebase: Suite Actions, the command palette and the CLI.
 *
 * Roles:
 * - A command carries out one kind of request. It is built once, with the receiver that holds the business work.
 * - An invoker holds commands and sends each request to one. It asks `canExecute` before offering it and again before
 *   running it, then calls `execute`. It knows nothing else about the command or its receiver.
 * - A simple command does its small work itself. A complex one delegates to its receiver.
 *
 * Rules:
 * - Types only. Each family adds what its invoker needs to find and show a command, such as a name or a label.
 * - Nothing else in the codebase is called a command.
 * @module
 */

/**
 * `Request` is what one call carries, `Outcome` what it returns, `Verdict` the answer to whether it may run, and
 * `Query` what that question needs when it is less than a whole request.
 */
export interface Command<Request = void, Outcome = void, Verdict = boolean, Query = Request> {
  /** Whether the request may run now, and why not when the verdict can say. Without it the command always may. */
  canExecute?(query: Query): Verdict
  execute(request: Request): Outcome
}
