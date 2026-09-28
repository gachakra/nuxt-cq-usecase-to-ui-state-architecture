import type { ComputedRef, Ref, ShallowRef } from 'vue'

import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * CommandUseCase の imperative な実行を Reactive State として表す。
 *
 * Command は mutation lifecycle と latest-invocation-wins semantics を持つため、
 * SSR-aware な Query 用 AsyncData を流用せず custom state として実装する。
 *
 * UseCase Output / Error は Presentation 変換せず `data` / `error` にそのまま保持する。
 * success / failure 後の imperative UI reaction は `watchCommandExecution` が観測する。
 */
export interface CommandExecution<Data, Input> {

  clear(): void

  readonly data: ShallowRef<Data | undefined>

  readonly error: ShallowRef<Error | undefined>

  execute(input: Input): Promise<Data | undefined>

  readonly pending: ComputedRef<boolean>

  readonly status: Ref<ExecutionStatus>
}
