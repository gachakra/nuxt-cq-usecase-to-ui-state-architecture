import { computed, shallowRef } from 'vue'

import type { CommandUseCase } from '~/contexts/Shared/usecases/CommandUseCase'
import type { CommandExecution } from '~/ui/execution/command/CommandExecution'
import type { CommandExecutionOptions } from '~/ui/execution/command/CommandExecutionOptions'
import { ExecutionStatus } from '~/ui/execution/shared/ExecutionStatus'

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

  return {
    clear,
    data,
    error: computed(() => {
      const currentFailure = failure.value
      return currentFailure === undefined
        ? undefined
        : presentError(currentFailure)
    }),
    execute,
    failure,
    pending: computed(() => status.value === ExecutionStatus.Pending),
    status,
  }
}
