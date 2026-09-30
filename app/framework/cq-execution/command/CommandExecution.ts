import type { ComputedRef, ShallowRef } from 'vue'

import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * 実際に完了した各Command invocationの結果を表す。
 *
 * 共有statusがpendingのままでも、このeventは実行ごとに発行される。
 */
export type CommandExecutionCompletion<Data> =
  | { readonly type: 'success', readonly data: Data }
  | { readonly type: 'failure', readonly error: Error }

/**
 * CommandUseCase の imperative な実行を Reactive State として表す。
 *
 * 各invocationは独立してUseCaseを実行し、個別のcompletionを発行する。
 * 共有stateは実行中の件数と最後に完了した結果を表す。
 * UseCase Output / Error はPresentation変換せず、`data` / `error`にそのまま保持する。
 */
export interface CommandExecution<Data, Inputs extends unknown[]> {

  /**
   * 表示用のdata / errorを消去する。実行中のUseCaseとその完了通知は取り消さない。
   *
   * 実行中ならstatusはpendingを保ち、全件完了後に最後の結果が反映される。
   */
  clear(): void

  /**
   * 各invocationの完了event。watchCommandExecutionが個別の通知に使用する。
   *
   * 実行前とclear後は`undefined`。同じ結果・Error instanceでも実行ごとに新しいeventになる。
   */
  readonly completion: ShallowRef<CommandExecutionCompletion<Data> | undefined>

  /**
   * 全invocationが完了したとき、最後に完了した成功のUseCase Output。
   *
   * 初期状態、実行中、最後のfailure後、clear後は`undefined`となる。
   */
  readonly data: ComputedRef<Data | undefined>

  /**
   * 全invocationが完了したとき、最後に完了したfailureのraw Error。
   *
   * 初期状態、実行中、最後のsuccess後、clear後は`undefined`となる。
   */
  readonly error: ComputedRef<Error | undefined>

  /**
   * UseCaseが要求する位置引数を渡し、呼び出しごとにCommandを実行する。
   *
   * 戻り値の`undefined`だけではsuccessful undefined Outputとfailureを区別できない。
   * 重複実行中は共有statusだけで各完了を識別できないため、個別の結果はcompletionで観測する。
   */
  execute(...inputs: Inputs): Promise<Data | undefined>

  /**
   * 未完了の実行がなく、最後に完了したCommandがfailureかを表す。
   */
  readonly hasFailed: ComputedRef<boolean>

  /**
   * 未完了の実行がなく、最後に完了したCommandがsuccessかを表す。
   */
  readonly hasSucceeded: ComputedRef<boolean>

  /**
   * 未完了のCommandが1件以上あるかを表す。
   */
  readonly pending: ComputedRef<boolean>

  /**
   * 実行中はpending、全件完了後は最後の完了結果を表す。
   *
   * clear後は未完了の実行があればpending、なければidleとなる。
   */
  readonly status: ComputedRef<ExecutionStatus>
}
