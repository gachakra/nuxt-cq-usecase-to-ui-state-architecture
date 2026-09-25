/**
 * Nuxt execution and presentation policy applied around a QueryUseCase.
 *
 * `server` and `lazy` intentionally use Nuxt vocabulary and stay outside the
 * application UseCase boundary. Their defaults match Nuxt: true and false.
 */
export interface QueryExecutionOptions<
  Output,
  Data,
  Failure extends Error,
  UiFailure,
> {

  readonly key?: string

  readonly lazy?: boolean

  readonly present?: (output: Output) => Data

  readonly presentError?: (failure: Failure) => UiFailure

  readonly server?: boolean
}
