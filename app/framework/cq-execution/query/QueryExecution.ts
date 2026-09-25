import type { ComputedRef, Ref } from 'vue'

import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * Reactive UI-side representation of one QueryUseCase execution.
 *
 * `failure` retains the traceable application error while `error` exposes its
 * presentation projection. The UseCase itself remains imperative.
 */
export interface QueryExecution<
  Data,
  Failure extends Error,
  UiFailure,
> {

  clear(): void

  readonly data: Ref<Data | undefined>

  readonly error: ComputedRef<UiFailure | undefined>

  execute(): Promise<void>

  readonly failure: Ref<Failure | undefined>

  readonly pending: Ref<boolean>

  refresh(): Promise<void>

  readonly status: Ref<ExecutionStatus>
}
