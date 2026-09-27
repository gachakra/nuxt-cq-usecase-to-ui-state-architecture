/**
 * Imperative UI effects triggered by CommandExecution transitions.
 */
export interface CommandExecutionWatcher<Data, Failure extends Error> {

  readonly onFailure?: (failure: Failure) => void

  readonly onSettled?: () => void

  readonly onStarted?: () => void

  readonly onSuccess?: (data: Data) => void
}
