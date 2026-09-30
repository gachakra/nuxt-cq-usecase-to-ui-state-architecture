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
export interface CommandExecution<Data, Inputs extends unknown[]> {

  /**
   * 現在のinvocationを無効化し、data / errorを`undefined`、statusをidleへ戻す。
   */
  clear(): void

  /**
   * 最新のCommand成功時にUseCaseが返したOutput。
   *
   * 初期状態、実行中、failure後、clear後は`undefined`となる。
   */
  readonly data: ShallowRef<Data | undefined>

  /**
   * 最新のCommand failureでUseCaseがthrowしたraw Error。
   *
   * 初期状態、実行中、success後、clear後は`undefined`となる。
   */
  readonly error: ShallowRef<Error | undefined>

  /**
   * UseCase が要求する位置引数を渡して Command を実行する。
   *
   * invocationが重なった場合は最新の実行だけがReactive Stateを更新する。戻り値の`undefined`だけでは
   * successful undefined Outputとfailureを区別できないため、結果判定にはstatus / errorを利用する。
   */
  execute(...inputs: Inputs): Promise<Data | undefined>

  /**
   * 最新のCommand lifecycleがerrorかをstatusから導出したReactive State。
   */
  readonly hasFailed: ComputedRef<boolean>

  /**
   * 最新のCommand lifecycleがsuccessかをstatusから導出したReactive State。
   */
  readonly hasSucceeded: ComputedRef<boolean>

  /**
   * Commandが実行中かをstatusから導出したReactive State。
   */
  readonly pending: ComputedRef<boolean>

  /**
   * Command lifecycleのidle / pending / success / errorを表すReactive State。
   */
  readonly status: Ref<ExecutionStatus>
}
