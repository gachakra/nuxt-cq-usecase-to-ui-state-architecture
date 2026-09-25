/**
 * Presentation policy applied to successful and failed command output.
 */
export interface CommandExecutionOptions<
  Output,
  Data,
  Failure extends Error,
  UiFailure,
> {

  readonly present?: (output: Output) => Data

  readonly presentError?: (failure: Failure) => UiFailure
}
