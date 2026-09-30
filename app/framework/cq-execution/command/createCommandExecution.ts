import { computed, shallowRef } from 'vue'

import type { CommandExecution, CommandExecutionCompletion } from '~/framework/cq-execution/command/CommandExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

interface CommandState<Output> {

  readonly data: Output | undefined

  readonly error: Error | undefined

  readonly status: ExecutionStatus
}

/**
 * imperative な CommandUseCase を custom Reactive State へ適応する。
 *
 * 各execute()は必ずUseCaseを実行し、その完了を個別のeventとして通知する。
 * status / pendingは未完了の実行がある間pendingを保つ。
 * data / errorは実行中でも直近に完了した実行の結果を表す。
 * UseCase Output / Error はPresentation変換せずに保持する。
 *
 * stateを一つのsnapshotとして更新するため、flush: 'sync' のwatcherが更新中に
 * execute() / clear()を呼んでも、元の更新が新しいstateを後から上書きしない。
 */
export function createCommandExecution<Inputs extends unknown[], Output>(
  commandUseCase: CommandUseCase<Inputs, Output>,
): CommandExecution<Output, Inputs> {

  const state = shallowRef<CommandState<Output>>({
    data: undefined,
    error: undefined,
    status: ExecutionStatus.Idle,
  })
  const completionEvent = shallowRef<CommandExecutionCompletion<Output>>()
  let inFlightCount = 0

  const completion = computed(() => completionEvent.value)
  const data = computed(() => state.value.data)
  const error = computed(() => state.value.error)
  const status = computed(() => state.value.status)
  const pending = computed(() => status.value === ExecutionStatus.Pending)
  const hasFailed = computed(() => status.value === ExecutionStatus.Error)
  const hasSucceeded = computed(() => status.value === ExecutionStatus.Success)

  async function execute(...inputs: Inputs): Promise<Output | undefined> {

    inFlightCount += 1
    state.value = {
      data: state.value.data,
      error: state.value.error,
      status: ExecutionStatus.Pending,
    }

    let result: Output

    try {
      result = await commandUseCase.execute(...inputs)
    }
    catch (thrown) {
      const errorObject = thrown instanceof Error
        ? thrown
        : new Error(
            'CommandUseCase threw a non-Error value.',
            { cause: thrown },
          )

      settle({ type: 'failure', error: errorObject })
      return undefined
    }

    settle({ type: 'success', data: result })
    return result
  }

  function settle(event: CommandExecutionCompletion<Output>): void {

    inFlightCount -= 1

    state.value = event.type === 'success'
      ? {
          data: event.data,
          error: undefined,
          status: inFlightCount > 0 ? ExecutionStatus.Pending : ExecutionStatus.Success,
        }
      : {
          data: undefined,
          error: event.error,
          status: inFlightCount > 0 ? ExecutionStatus.Pending : ExecutionStatus.Error,
        }

    // stateの更新で同期watcherが次の実行を始めても、元の完了通知は失わない。
    // ここから先に元の実行によるstate更新はない。
    completionEvent.value = event
  }

  function clear(): void {

    state.value = {
      data: undefined,
      error: undefined,
      status: inFlightCount > 0 ? ExecutionStatus.Pending : ExecutionStatus.Idle,
    }
    completionEvent.value = undefined
  }

  return {
    clear,
    completion,
    data,
    error,
    execute,
    hasFailed,
    hasSucceeded,
    pending,
    status,
  }
}
