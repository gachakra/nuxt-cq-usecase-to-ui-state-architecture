import type { ComputedRef, Ref } from 'vue'
import { computed } from 'vue'
import { useAsyncData } from '#app'
import type { ExecutionStatus } from '~/ui/execution/shared/execution-status'

export interface QueryUseCase<Output> {
  execute(): Promise<Output>
}

export type QueryExecutionOptions<Output, Data, Failure extends Error, UiFailure> = {
  key?: string
  lazy?: boolean
  present?: (output: Output) => Data
  presentError?: (failure: Failure) => UiFailure
  server?: boolean
}

export interface QueryExecution<Data, Failure extends Error, UiFailure> {
  clear(): void
  data: Ref<Data | undefined>
  error: ComputedRef<UiFailure | undefined>
  execute(): Promise<void>
  failure: Ref<Failure | undefined>
  pending: Ref<boolean>
  refresh(): Promise<void>
  status: Ref<ExecutionStatus>
}

export function createQueryExecution<
  Output,
  Data = Output,
  Failure extends Error = Error,
  UiFailure = Failure,
>(
  queryUseCase: QueryUseCase<Output>,
  options: QueryExecutionOptions<Output, Data, Failure, UiFailure> = {},
): QueryExecution<Data, Failure, UiFailure> {
  const present = options.present
    ?? ((output: Output) => output as unknown as Data)
  const presentError = options.presentError
    ?? ((failure: Failure) => failure as unknown as UiFailure)

  const asyncData = useAsyncData<Data, Failure>(
    options.key ?? defaultKeyFor(queryUseCase),
    async () => present(await queryUseCase.execute()),
    {
      deep: false,
      lazy: options.lazy ?? false,
      server: options.server ?? true,
    },
  )

  const failure = asyncData.error as Ref<Failure | undefined>

  return {
    clear: asyncData.clear,
    data: asyncData.data as Ref<Data | undefined>,
    error: computed(() => {
      const currentFailure = failure.value
      return currentFailure === undefined
        ? undefined
        : presentError(currentFailure)
    }),
    execute: async () => {
      await asyncData.execute()
    },
    failure,
    pending: asyncData.pending,
    refresh: async () => {
      await asyncData.refresh()
    },
    status: asyncData.status as Ref<ExecutionStatus>,
  }
}

function defaultKeyFor(queryUseCase: QueryUseCase<unknown>): string {
  const name = queryUseCase.constructor.name || 'anonymous'
  return `query:${name}`
}

