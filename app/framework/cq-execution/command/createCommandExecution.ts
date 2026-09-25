import { computed, shallowRef } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecutionOptions } from '~/framework/cq-execution/command/CommandExecutionOptions'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * Adapts an imperative CommandUseCase to custom reactive UI execution state.
 *
 * A monotonically increasing revision prevents an older overlapping command
 * from replacing state produced by a newer invocation.
 */
export function createCommandExecution<
  Input,
  Output,
  Data = Output,
  Failure extends Error = Error,
  UiFailure = Failure,
>(
  commandUseCase: CommandUseCase<Input, Output>,
  options: CommandExecutionOptions<Output, Data, Failure, UiFailure> = {},
): CommandExecution<Data, Failure, UiFailure, Input> {

  const data = shallowRef<Data>()
  const failure = shallowRef<Failure>()
  const status = shallowRef<ExecutionStatus>(ExecutionStatus.Idle)
  const present = options.present
    ?? ((output: Output) => output as unknown as Data)
  const presentError = options.presentError
    ?? ((currentFailure: Failure) => currentFailure as unknown as UiFailure)
  let revision = 0

  async function execute(input: Input): Promise<Data | undefined> {

    const executionRevision = ++revision
    data.value = undefined
    failure.value = undefined
    status.value = ExecutionStatus.Pending

    try {
      const result = present(await commandUseCase.execute(input))

      if (executionRevision === revision) {
        data.value = result
        status.value = ExecutionStatus.Success
      }

      return result
    }
    catch (error) {
      if (executionRevision === revision) {
        failure.value = error as Failure
        status.value = ExecutionStatus.Error
      }

      return undefined
    }
  }

  function clear(): void {

    revision += 1
    data.value = undefined
    failure.value = undefined
    status.value = ExecutionStatus.Idle
  }

  const error = computed(() => {
    const currentFailure = failure.value

    return currentFailure === undefined
      ? undefined
      : presentError(currentFailure)
  })

  const pending = computed(
    () => status.value === ExecutionStatus.Pending,
  )

  return {
    clear,
    data,
    error,
    execute,
    failure,
    pending,
    status,
  }
}
