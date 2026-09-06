import type { ComputedRef, Ref, ShallowRef } from 'vue'
import { computed, shallowRef } from 'vue'
import type { ExecutionStatus } from '~/ui/execution/shared/execution-status'

export interface CommandUseCase<Input, Output> {
  execute(input: Input): Promise<Output>
}

export type CommandExecutionOptions<Output, Data, Failure extends Error, UiFailure> = {
  present?: (output: Output) => Data
  presentError?: (failure: Failure) => UiFailure
}

export interface CommandExecution<Data, Failure extends Error, UiFailure, Input> {
  clear(): void
  data: ShallowRef<Data | undefined>
  error: ComputedRef<UiFailure | undefined>
  execute(input: Input): Promise<Data | undefined>
  failure: ShallowRef<Failure | undefined>
  pending: ComputedRef<boolean>
  status: Ref<ExecutionStatus>
}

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
  const status = shallowRef<ExecutionStatus>('idle')
  const present = options.present
    ?? ((output: Output) => output as unknown as Data)
  const presentError = options.presentError
    ?? ((currentFailure: Failure) => currentFailure as unknown as UiFailure)
  let revision = 0

  async function execute(input: Input): Promise<Data | undefined> {
    const executionRevision = ++revision
    data.value = undefined
    failure.value = undefined
    status.value = 'pending'

    try {
      const result = present(await commandUseCase.execute(input))

      if (executionRevision === revision) {
        data.value = result
        status.value = 'success'
      }

      return result
    }
    catch (error) {
      if (executionRevision === revision) {
        failure.value = error as Failure
        status.value = 'error'
      }

      return undefined
    }
  }

  function clear(): void {
    revision += 1
    data.value = undefined
    failure.value = undefined
    status.value = 'idle'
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
    pending: computed(() => status.value === 'pending'),
    status,
  }
}

