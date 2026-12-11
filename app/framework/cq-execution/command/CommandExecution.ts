import type { ComputedRef, WatchStopHandle } from 'vue'

import type { CommandExecutionWatcher } from '~/framework/cq-execution/command/watchCommandExecution'
import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { UiError } from '~/framework/error/UiError'

/**
 * Command invocationごとの完了結果を識別する値。
 *
 * aggregateなExecutionStatusとは独立し、実行中でも個別の完了を表せる。
 */
export const CommandExecutionCompletionType = {
  Failure: 'failure',
  Success: 'success',
} as const

/**
 * CommandExecutionCompletionTypeが公開するliteral値のunion。
 */
export type CommandExecutionCompletionType =
    typeof CommandExecutionCompletionType[
        keyof typeof CommandExecutionCompletionType
        ]

/**
 * 実際に完了した各Command invocationの結果を表す。
 *
 * 共有statusがpendingのままでも、このeventは実行ごとに発行される。
 */
export type CommandExecutionCompletion<Data> =
    | { readonly type: typeof CommandExecutionCompletionType.Success, readonly data: Data }
    | { readonly type: typeof CommandExecutionCompletionType.Failure, readonly error: Error }

/**
 * CommandUseCase の imperative な実行を Reactive State として表す。
 *
 * 各invocationは独立してUseCaseを実行し、個別のcompletionを発行する。
 * pendingCountは未完了件数、status / isPendingはaggregate lifecycleを表す。
 * data / errorは直近に完了した結果を表す。
 * UseCase Output / Error はPresentation変換せず、`data` / `error`にそのまま保持する。
 */
export interface CommandExecution<Data, Inputs extends unknown[]> {

  /**
   * 表示用のdata / errorを消去する。実行中のUseCaseとその完了通知は取り消さない。
   *
   * 実行中ならstatusはpendingを保つ。clear後に完了した各invocationは、
   * 他の実行が残っていてもdata / errorへ直ちに反映される。
   * 全件完了後には最後に完了した結果が残る。
   */
  clear(): void

  /**
   * 各invocationの完了eventを読み取る低レベルなstate。
   *
   * 発行元はExecution内部が所有し、外部から書き換えられない。
   * 通常のUI reactionは直接watchせず.watch()またはwatchCommandExecutionを使用する。
   * 実行前とclear後は`undefined`。同じ結果・Error instanceでも実行ごとに新しいeventになる。
   */
  readonly completion: ComputedRef<CommandExecutionCompletion<Data> | undefined>

  /**
   * 直近に完了した成功のUseCase Output。未完了の実行があっても保持する。
   *
   * 初期状態、最後のfailure後、clear後は`undefined`となる。
   * 新しい実行を開始しても、次の完了またはclearまでは前回の値を保持する。
   */
  readonly data: ComputedRef<Data | undefined>

  /**
   * 直近に完了したfailureのError。未完了の実行があっても保持する。
   *
   * UseCaseがErrorを投げた場合は同じinstanceを保持する。
   * Error以外を投げた場合だけnative Errorで包み、元の値をcauseに保持する。
   * Presentation向けのUiError変換はここでは行わない。
   *
   * 初期状態、最後のsuccess後、clear後は`undefined`となる。
   * 新しい実行を開始しても、次の完了またはclearまでは前回の値を保持する。
   */
  readonly error: ComputedRef<Error | undefined>

  /**
   * 全invocation完了後のaggregate Error状態にだけ対応するUI表示用Error。
   *
   * 直近failureのError snapshotがpending中に残っていてもundefinedとする。
   * 個別invocationのfailure reactionはwatchCommandExecutionが継続して通知する。
   * 元のError instance / causeを変更しないread-only projection。
   */
  readonly uiError: ComputedRef<UiError | undefined>

  /**
   * uiError.userMessageのread-only projection。独立した通知や履歴は所有しない。
   */
  readonly uiErrorMessage: ComputedRef<string | undefined>

  /**
   * UseCaseが要求する位置引数を渡し、呼び出しごとにCommandを実行する。
   *
   * 戻り値の`undefined`だけではsuccessful undefined Outputとfailureを区別できない。
   * 重複実行中は共有statusだけで各完了を識別できないため、個別の結果はcompletionで観測する。
   */
  execute(...inputs: Inputs): Promise<Data | undefined>

  /**
   * 未完了の実行がなく、直近に完了したCommandがfailureかを表す。
   *
   * errorが残っていても実行中はfalseになる。
   * 他の invocation が未完了なら `watchCommandExecution.onFailure` 内でも false となる。
   * 個別の failure reaction は callback の error を根拠とし、isError を追加条件にしない。
   */
  readonly isError: ComputedRef<boolean>

  /**
   * 未完了の実行がなく、初期状態またはclear後のidleかを表す。
   * 一度も実行していないという履歴判定ではない。
   */
  readonly isIdle: ComputedRef<boolean>

  /**
   * 未完了の実行がなく、直近に完了したCommandがsuccessかを表す。
   *
   * dataが残っていても実行中はfalseになる。
   * 他の invocation が未完了なら `watchCommandExecution.onSuccess` 内でも false となる。
   * 個別の success reaction は callback の data を根拠とし、isSuccess を追加条件にしない。
   */
  readonly isSuccess: ComputedRef<boolean>

  /**
   * 未完了のCommandが1件以上あるかを表す。
   */
  readonly isPending: ComputedRef<boolean>

  /**
   * 開始済みでまだ完了していないinvocationの件数。
   *
   * 常に0以上で、0より大きいこととisPending / status === Pendingが一致する。
   * data / error / statusと同じsnapshotから導出し、同期watcherにも整合した値を公開する。
   * clearは件数を変更せず、operationの取消しや完了通知の抑制を意味しない。
   */
  readonly pendingCount: ComputedRef<number>

  /**
   * 実行中はpending、全件完了後は最後の完了結果を表す。
   *
   * clear後は未完了の実行があればpending、なければidleとなる。
   */
  readonly status: ComputedRef<ExecutionStatus>

  /**
   * 登録後の各invocationの完了を観測する。過去のcompletionは再通知しない。
   *
   * watchCommandExecutionへ同期的に委譲し、呼び出し時のactive effect scopeで購読する。
   * scope外ではcallerが返されたstopで解除する。呼び出しごとに独立した購読となる。
   * UiError変換はWatcher boundaryが所有し、error snapshotのidentityは変更しない。
   */
  watch(watcher: CommandExecutionWatcher<Data>): WatchStopHandle
}
