import { computed, shallowRef } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * imperative な CommandUseCase を custom Reactive State へ適応する。
 *
 * UseCase Output は変換せずそのまま `data` に保持し、UseCase Error も raw `error` として
 * 保持する。Presentation / UiError への変換は CQ Execution の外側で行う。
 *
 * monotonically increasing な revision により、overlap した古い Command の完了結果が
 * より新しい invocation の state を上書きしない latest-invocation-wins semantics を保証する。
 * failure は status を Error にしてから error を公開し、sync な onFailure callback が
 * 一貫した完了状態を観測できるようにする。
 */
export function createCommandExecution<Input, Output>(
  commandUseCase: CommandUseCase<Input, Output>,
): CommandExecution<Output, Input> {

  const data = shallowRef<Output>()
  const error = shallowRef<Error>()
  const status = shallowRef<ExecutionStatus>(ExecutionStatus.Idle)
  let currentRevision = 0

  async function execute(input: Input): Promise<Output | undefined> {

    const revisionOfThisExecution = ++currentRevision
    data.value = undefined
    error.value = undefined
    status.value = ExecutionStatus.Pending

    /**
     * この実行が共有stateの更新対象から外れたか判定する。
     *
     * 後続のexecute()やclear()でcurrentRevisionが進むと、
     * 開始時に保持したrevisionOfThisExecutionと一致しなくなる。
     */
    function isThisExecutionInvalidated(): boolean {
      return revisionOfThisExecution !== currentRevision
    }

    try {
      const result = await commandUseCase.execute(input)
      // この実行を待つ間に同じインスタンスで再実行やclear()が行われた場合、
      // 古い結果を現在のstateへ反映しない。
      if (isThisExecutionInvalidated()) {
        return result
      }

      data.value = result
      // dataをwatch(..., { flush: 'sync' })で監視し、そのcallback内で
      // execute()やclear()を呼ぶと、この代入中にcurrentRevisionが変わる。
      // 古い実行のsuccessで、新しいpending/idleを上書きしない。
      if (isThisExecutionInvalidated()) {
        return result
      }

      status.value = ExecutionStatus.Success
      return result
    }
    catch (caughtError) {

      if (isThisExecutionInvalidated()) {
        return undefined
      }

      const errorObject = caughtError instanceof Error
        ? caughtError
        : new Error(
            'CommandUseCase threw a non-Error value.',
            { cause: caughtError },
          )

      status.value = ExecutionStatus.Error
      // statusをwatch(..., { flush: 'sync' })で監視し、そのcallback内で
      // execute()やclear()を呼ぶと、この代入中にcurrentRevisionが変わる。
      // 古いfailureを、新しい実行やclear後のstateへ反映しない。
      if (isThisExecutionInvalidated()) {
        return undefined
      }

      error.value = errorObject
      return undefined
    }
  }

  function clear(): void {

    // 処理中のexecute()自体は止めないが、完了後の結果で初期化したstateを
    // 再び上書きしないように、このインスタンスのrevisionを進める。
    currentRevision += 1
    data.value = undefined
    error.value = undefined
    status.value = ExecutionStatus.Idle
  }

  const hasFailed = computed(
    () => status.value === ExecutionStatus.Error,
  )

  const hasSucceeded = computed(
    () => status.value === ExecutionStatus.Success,
  )

  const pending = computed(
    () => status.value === ExecutionStatus.Pending,
  )

  return {
    clear,
    data,
    error,
    execute,
    hasFailed,
    hasSucceeded,
    pending,
    status,
  }
}
