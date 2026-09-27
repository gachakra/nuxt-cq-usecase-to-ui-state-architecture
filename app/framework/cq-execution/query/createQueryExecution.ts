import { useAsyncData } from '#imports'
import { computed } from 'vue'
import type { Ref } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { QueryExecutionOptions } from '~/framework/cq-execution/query/QueryExecutionOptions'
import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * Adapts an imperative QueryUseCase to Nuxt AsyncData-backed UI state.
 *
 * @example
 * ```ts
 * const query = createQueryExecution(useCase, {
 *   server: true,
 *   lazy: false,
 * })
 * ```
 *
 * @remarks
 * Nuxt execution policy and presentation mapping belong here rather than in
 * the UseCase or repository.
 */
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

  const clear = asyncData.clear
  const data = asyncData.data as Ref<Data | undefined>
  const failure = asyncData.error as Ref<Failure | undefined>
  const pending = asyncData.pending
  const status = asyncData.status as Ref<ExecutionStatus>

  const error = computed(() => {
    const currentFailure = failure.value

    return currentFailure === undefined
      ? undefined
      : presentError(currentFailure)
  })

  const execute = async (): Promise<void> => {
    await asyncData.execute()
  }

  const refresh = async (): Promise<void> => {
    await asyncData.refresh()
  }

  return {
    clear,
    data,
    error,
    execute,
    failure,
    pending,
    refresh,
    status,
  }
}

function defaultKeyFor(queryUseCase: QueryUseCase<unknown>): string {

  const name = queryUseCase.constructor.name || 'anonymous'
  return `query:${name}`
}
