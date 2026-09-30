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
  let revision = 0

  async function execute(input: Input): Promise<Output | undefined> {

    const executionRevision = ++revision
    data.value = undefined
    error.value = undefined
    status.value = ExecutionStatus.Pending

    try {
      const result = await commandUseCase.execute(input)

      if (executionRevision === revision) {
        data.value = result

        // dataのsync watcherが次のCommandを開始した場合は、そのpendingを維持する。
        if (executionRevision === revision) {
          status.value = ExecutionStatus.Success
        }
      }

      return result
    }
    catch (caughtError) {
      if (executionRevision === revision) {
        const failure = caughtError instanceof Error
          ? caughtError
          : new Error(
              'CommandUseCase threw a non-Error value.',
              { cause: caughtError },
            )
        status.value = ExecutionStatus.Error

        // syncなstatus watcherが再実行した場合、古いfailureで新しいstateを上書きしない。
        if (executionRevision === revision) {
          error.value = failure
        }
      }

      return undefined
    }
  }

  function clear(): void {

    revision += 1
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
