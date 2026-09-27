import type { ComputedRef, Ref, ShallowRef } from 'vue'

import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * Reactive UI-side representation of one CommandUseCase execution.
 *
 * This project intentionally uses a custom command state rather than
 * AsyncData because mutation lifecycle and replacement semantics differ from
 * SSR-aware query data.
 */
export interface CommandExecution<
  Data,
  Failure extends Error,
  UiFailure,
  Input,
> {

  clear(): void

  readonly data: ShallowRef<Data | undefined>

  readonly error: ComputedRef<UiFailure | undefined>

  execute(input: Input): Promise<Data | undefined>

  readonly failure: ShallowRef<Failure | undefined>

  readonly pending: ComputedRef<boolean>

  readonly status: Ref<ExecutionStatus>
}
