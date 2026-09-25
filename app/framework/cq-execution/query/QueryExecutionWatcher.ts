/**
 * Imperative UI effects triggered by meaningful QueryExecution transitions.
 *
 * Derived rendering state should read Execution refs directly rather than be
 * duplicated through these callbacks.
 */
export interface QueryExecutionWatcher<Data, Failure extends Error> {

  readonly onDataUpdated?: (data: Data) => void

  readonly onFailure?: (failure: Failure) => void

  readonly onSettled?: () => void

  readonly onStarted?: () => void
}
