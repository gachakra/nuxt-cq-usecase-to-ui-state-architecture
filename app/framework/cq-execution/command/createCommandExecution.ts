import { computed, shallowRef } from 'vue'
import type { WatchStopHandle } from 'vue'

import { CommandExecutionCompletionType } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecution, CommandExecutionCompletion } from '~/framework/cq-execution/command/CommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import type { CommandExecutionWatcher } from '~/framework/cq-execution/command/watchCommandExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { ExecutionLogger } from '~/framework/cq-execution/shared/ExecutionLogger'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'
import { UiError } from '~/framework/error/UiError'

/**
 * UIに公開する件数 / data / error / statusの一時点をまとめて保持する。
 *
 * data / errorは直近の完了結果、statusは実行全体の状態なので、
 * 重複実行中はdataやerrorが存在してもstatusはpendingになり得る。
 */
interface CommandState<Output> {

  readonly data: Output | undefined

  readonly error: Error | undefined

  readonly pendingCount: number

  readonly status: ExecutionStatus
}

/**
 * imperative な CommandUseCase を custom Reactive State へ適応する。
 *
 * 1. execute()ごとに未完了件数を増やし、前回結果を保持したままpendingにする。
 * 2. UseCaseを実行し、成功と失敗を共通のsettle()へ渡す。
 * 3. settle()で未完了件数と共有stateを更新してから、個別の完了eventを発行する。
 *
 * 例えば2件が重なり、後発が先に成功すると、未完了件数は2→1、
 * dataは後発の結果になってもstatusはpendingのままになる。
 * 先発が最後に完了した時点で件数は1→0となり、statusがsuccess / errorへ移る。
 * どちらの完了も、それぞれ一度ずつ通知する。
 *
 * data / errorは直近の完了結果、status / isPendingは実行全体の状態を表す。
 * UseCase Output / ErrorはPresentation変換せずに保持する。
 * 共有stateを一つのsnapshotとして更新し、その後に元の実行によるstate更新をしないため、
 * flush: 'sync'のwatcherがexecute() / clear()へ再入しても新しい状態を上書きしない。
 */
export function createCommandExecution<Inputs extends unknown[], Output>(
    commandUseCase: CommandUseCase<Inputs, Output>,
): CommandExecution<Output, Inputs> {

  // 共有表示stateは一つのrefにまとめ、部分的な更新を同期watcherへ見せない。
  const state = shallowRef<CommandState<Output>>({
    data:         undefined,
    error:        undefined,
    pendingCount: 0,
    status:       ExecutionStatus.Idle,
  })

  // 個別の完了eventは内部refから発行し、公開時はcomputedでread-onlyにする。
  const completionEvent = shallowRef<CommandExecutionCompletion<Output>>()

  // correlation only。Execution instance 内の連番を clear() で再利用しない。
  let invocationSequence = 0

  const completion = computed(() => completionEvent.value)
  const data = computed(() => state.value.data)
  const error = computed(() => state.value.error)
  const pendingCount = computed(() => state.value.pendingCount)
  const status = computed(() => state.value.status)

  // 結果がdata / errorに残っていても、実行中の成功・失敗flagは立てない。
  // 個別の完了callbackは他の実行が残っていても呼ばれるため、flagを追加条件にしない。
  const isError = computed(() => status.value === ExecutionStatus.Error)
  const isIdle = computed(() => status.value === ExecutionStatus.Idle)
  const isPending = computed(() => status.value === ExecutionStatus.Pending)
  const isSuccess = computed(() => status.value === ExecutionStatus.Success)

  // 直近のError snapshotではなくaggregate lifecycleでgateする。
  // pending中の個別failureは既存completion watcherが通知する。
  const uiError = computed(() => {
    if (!isError.value) {
      return undefined
    }
    const failure = error.value
    return failure === undefined ? undefined : UiError.from(failure)
  })
  const uiErrorMessage = computed(() => uiError.value?.userMessage)

  /**
   * 1回のCommand実行を開始し、その呼び出し自身の結果を返す。
   *
   * 重複実行やclear()によってUseCaseを省略・取消ししない。
   * catchはUseCaseのawaitだけを囲み、後続のsettle()やwatcherのErrorを
   * UseCase failureとして誤って扱わない。
   *
   * @param inputs - CommandUseCaseへそのまま渡す位置引数。
   * @returns この呼び出しの成功結果。failure時もundefinedなので、戻り値だけでは成否を判定できない。
   */
  async function execute(...inputs: Inputs): Promise<Output | undefined> {

    // pending snapshot の同期 watcher が再入する前に、この呼び出しの ID を確定する。
    const invocationId = ++invocationSequence

    // まずこの呼び出しを未完了に加え、前回のdata / errorは次の完了まで保持する。
    state.value = {
      data:         state.value.data,
      error:        state.value.error,
      pendingCount: state.value.pendingCount + 1,
      status:       ExecutionStatus.Pending,
    }

    let result: Output

    // 各execute()はそれぞれUseCaseを呼び、他の実行とは独立に完了を待つ。
    try {
      result = await commandUseCase.execute(...inputs)
    }
    catch (thrown) {
      // JavaScriptはError以外もthrowできる。公開errorのError型を守るため、
      // その場合だけ包み、元の値はcauseに残す。
      const errorObject = thrown instanceof Error
          ? thrown
          : new Error(
              'CommandUseCase threw a non-Error value.',
              { cause: thrown },
          )

      ExecutionLogger.commandFailed(
          errorObject,
          commandUseCase,
          invocationId,
      )
      settle({ type: CommandExecutionCompletionType.Failure, error: errorObject })
      return undefined
    }

    settle({ type: CommandExecutionCompletionType.Success, data: result })
    return result
  }

  /**
   * 1件の完了を共有表示stateへ反映し、その実行固有の完了eventを発行する。
   *
   * 件数を減らした後、data / errorは今回の結果へ必ず更新する。
   * 他の実行が残るならstatusはpendingを維持し、最後の1件ならsuccess / errorにする。
   * snapshotを先に公開するため、完了callbackは更新済みのstateを読める。
   * event発行後は元の実行によるstate更新をしないため、callbackが次の実行を
   * 開始してもそのpending状態を上書きしない。
   *
   * @param event - この呼び出し固有の成功結果またはraw Error。
   */
  function settle(event: CommandExecutionCompletion<Output>): void {

    // 件数も同じsnapshotが所有する。代入前に別refだけを減算する中間状態を作らない。
    const remainingCount = state.value.pendingCount - 1

    // 直近結果とaggregateな件数 / statusを一つのsnapshotで公開する。
    const statusAfterAllComplete = event.type === CommandExecutionCompletionType.Success
        ? ExecutionStatus.Success
        : ExecutionStatus.Error

    const nextStatus = remainingCount > 0
        ? ExecutionStatus.Pending
        : statusAfterAllComplete

    state.value = event.type === CommandExecutionCompletionType.Success
        ? {
          data:         event.data,
          error:        undefined,
          pendingCount: remainingCount,
          status:       nextStatus,
        }
        : {
          data:         undefined,
          error:        event.error,
          pendingCount: remainingCount,
          status:       nextStatus,
        }

    // 共有statusがpendingのままでも、今回の完了を個別に通知する。
    // stateの同期watcherが次のexecute() / clear()を呼んでも、この通知は失わない。
    completionEvent.value = event
  }

  /**
   * 表示用stateと直近eventを消去する。実行中のUseCaseは取り消さない。
   *
   * 未完了件数は変えないため、実行中ならpendingを保つ。
   * その後の完了は通常どおりstateへ反映し、個別に通知する。
   */
  function clear(): void {

    state.value = {
      data:         undefined,
      error:        undefined,
      pendingCount: state.value.pendingCount,
      status:       state.value.pendingCount > 0 ? ExecutionStatus.Pending : ExecutionStatus.Idle,
    }

    // 過去の完了eventだけを消す。進行中の実行は後で新しいeventを発行できる。
    completionEvent.value = undefined
  }

  /**
   * 呼び出し時のactive effect scopeへ同期的に登録する。
   * 通知・UiError変換・stopはStandalone Watcherに委譲し、生成元scopeへ固定しない。
   */
  function watch(watcher: CommandExecutionWatcher<Output>): WatchStopHandle {
    return watchCommandExecution(execution, watcher)
  }

  const execution: CommandExecution<Output, Inputs> = {
    clear,
    completion,
    data,
    error,
    uiError,
    uiErrorMessage,
    execute,
    isError,
    isIdle,
    isPending,
    isSuccess,
    pendingCount,
    status,
    watch,
  }

  return execution
}
