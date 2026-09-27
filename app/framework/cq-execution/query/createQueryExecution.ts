import { useAsyncData } from '#imports'
import type { Ref } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { QueryExecutionOptions } from '~/framework/cq-execution/query/QueryExecutionOptions'
import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * imperative な QueryUseCase を Nuxt AsyncData-backed な Reactive State へ適応する。
 *
 * UseCase Output はそのまま `QueryExecution.data` へ保持する。
 * Presenter / ViewModel / Form への変換は行わず、Application と Presentation の Boundary を
 * CQ Execution 内へ取り込まない。
 *
 * `server: true` の Output は Nuxt payload を経由できる serialize-safe / browser-safe な
 * representation であることを caller 側の contract とする。
 */
export function createQueryExecution<Output>(
  queryUseCase: QueryUseCase<Output>,
  options: QueryExecutionOptions = {},
): QueryExecution<Output> {

  const asyncData = useAsyncData<Output, Error>(
    options.key ?? defaultKeyFor(queryUseCase),
    () => queryUseCase.execute(),
    {
      deep: false,
      lazy: options.lazy ?? false,
      server: options.server ?? true,
    },
  )

  const clear = asyncData.clear
  const data = asyncData.data as Ref<Output | undefined>
  const error = asyncData.error as Ref<Error | undefined>
  const pending = asyncData.pending
  const status = asyncData.status as Ref<ExecutionStatus>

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
    pending,
    refresh,
    status,
  }
}

function defaultKeyFor(queryUseCase: QueryUseCase<unknown>): string {

  const name = queryUseCase.constructor.name || 'anonymous'
  return `query:${name}`
}
