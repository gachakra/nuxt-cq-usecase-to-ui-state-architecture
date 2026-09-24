import { useAsyncData } from '#imports'
import { computed } from 'vue'
import type { Ref } from 'vue'

import type { QueryUseCase } from '~/contexts/Shared/usecases/QueryUseCase'
import type { QueryExecution } from '~/ui/execution/query/QueryExecution'
import type { QueryExecutionOptions } from '~/ui/execution/query/QueryExecutionOptions'
import type { ExecutionStatus } from '~/ui/execution/shared/ExecutionStatus'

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
