import { useAsyncData } from '#imports'
import type { Ref } from 'vue'

import { createQueryExecutionError } from '~/framework/cq-execution/query/createQueryExecutionError'
import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'
import type { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'

/**
 * QueryUseCase を Nuxt AsyncData へ適応するときの execution policy。
 *
 * AsyncData key は Reactive Execution の identity なので factory の独立した引数とし、
 * `server` / `lazy` だけを behavior option として扱う。これらは Nuxt と同じ vocabulary を
 * 使用し、default も Nuxt と揃えて `server: true` / `lazy: false` とする。
 *
 * `server: true` の Query Output は Nuxt payload を通って browser へ渡り得るため、
 * serialize 可能であり、かつ browser へ公開してよい Domain / Application representation
 * でなければならない。CQ Execution はその representation を Presentation 用に変換しない。
 */
export interface QueryExecutionOptions {

  readonly lazy?: boolean

  readonly server?: boolean
}

/**
 * imperative な QueryUseCase を Nuxt AsyncData-backed な Reactive State へ適応する。
 *
 * UseCase Output はそのまま `QueryExecution.data` へ保持する。
 * Presenter / ViewModel / Form への変換は行わず、Application と Presentation の Boundary を
 * CQ Execution 内へ取り込まない。
 *
 * Error だけは Nuxt AsyncData 自身が createError() normalization を行うため、
 * Query boundary で `createQueryExecutionError()` を通してから throw する。
 * 同一 runtime の original Error は cause に保持し、SSR hydration を越えて必要な
 * browser-safe UseCaseError 情報だけを error.data に格納する。
 *
 * `server: true` の Output は Nuxt payload を経由できる serialize-safe / browser-safe な
 * representation であることを caller 側の contract とする。
 */
export function createQueryExecution<Output>(
  queryUseCase: QueryUseCase<Output>,
  key: string,
  options: QueryExecutionOptions = {},
): QueryExecution<Output> {

  const asyncData = useAsyncData<Output, UseCaseErrorPayload | undefined>(
    key,
    async () => {
      try {
        return await queryUseCase.execute()
      }
      catch (error) {
        throw createQueryExecutionError(error)
      }
    },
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
