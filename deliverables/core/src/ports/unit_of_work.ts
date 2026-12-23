/**
 * A transaction lends one area's repositories to a single application operation.
 * Returning a failed Result from execute rolls back every staged write.
 * @module
 */
export interface UnitOfWork<TRead, TWrite extends TRead> {
  execute<T>(work: (context: TWrite) => Promise<T>): Promise<T>
  executeReadOnly<T>(work: (context: TRead) => Promise<T>): Promise<T>
}
