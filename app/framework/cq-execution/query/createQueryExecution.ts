import { useAsyncData } from '#imports'
import { createError } from 'h3'
import { computed } from 'vue'
import type { Ref, WatchStopHandle } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/watchQueryExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { ExecutionLogger } from '~/framework/cq-execution/shared/ExecutionLogger'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'
import { UiError } from '~/framework/error/UiError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'

/**
 * QueryUseCase を Nuxt AsyncData へ適応するときの execution policy。
 *
 * `initial` は自動実行する runtime を表す。`server` は SSR、`client` は browser、
 * `manual` は自動実行なしであり、`execute()` / `refresh()` の呼び出し側が timing を決める。
 * `lazy` は automatic execution の navigation blocking policy。`deep` は Query Output を
 * deep reactive に保持する必要がある場合だけ有効にする。
 * Nuxt useAsyncData 自体は await しないため、lazy:false でも SPA 遷移先で
 * Pending UI を描画できる。初回 SSR は lazy にかかわらず Query を待つ。
 *
 * `initial: server` の Query Output は Nuxt payload を通って browser へ渡り得るため、
 * serialize 可能であり、かつ browser へ公開してよい Domain / Application representation
 * でなければならない。CQ Execution はその representation を Presentation 用に変換しない。
 */
export interface QueryExecutionOptions {

  /**
   * Queryを自動実行するruntime。defaultは`server`。
   */
  readonly initial?: QueryExecutionInitial

  /**
   * automatic executionでnavigation完了をblockしないか。defaultは`false`。
   */
  readonly lazy?: boolean

  /**
   * Query Outputをdeep reactiveに保持するか。defaultは`false`。
   */
  readonly deep?: boolean
}

/**
 * QueryExecutionのinitial execution policy。
 *
 * - `server`: SSRで自動実行し、client-side navigationでも必要に応じて自動実行する
 * - `client`: SSRでは実行せず、browserの準備後に自動実行する
 * - `manual`: server / clientのどちらでも自動実行しない
 */
export type QueryExecutionInitial =
    | 'server'
    | 'client'
    | 'manual'

/**
 * QueryUseCase へ渡す query を execution ごとに生成する。
 */
export type QueryBuilder<Query> = () => Query

/**
 * imperative な QueryUseCase を Nuxt AsyncData-backed な Reactive State へ適応する。
 *
 * UseCase Output はそのまま `QueryExecution.data` へ保持する。
 * Presenter / ViewModel / Form への変換は行わず、Application と Presentation の Boundary を
 * CQ Execution 内へ取り込まない。
 *
 * Factory 自体は同期的に QueryExecution を返す。useAsyncData は await せず、
 * 初回 Query が pending の間も UI が Reactive State と watcher を組み立てられる。
 * 非同期なのは内部の QueryUseCase handler と Execution.execute() / refresh() である。
 * 現構成では lazy:false でも SPA 遷移先が pending を表示し得る一方、
 * initial:'server' の通常 SSR は lazy に関係なく取得完了後に HTML を返す。
 * await / lazy / SSR の詳細は docs/architecture/03-cq-usecases-and-execution.md に記載する。
 *
 * Error だけは Nuxt AsyncData 自身が createError() normalization を行うため、
 * Query boundary で `createExecutionError()` を通してから throw する。
 * 同一 runtime の original Error は cause に保持し、SSR hydration を越えて必要な
 * browser-safe UseCaseError 情報だけを error.data に格納する。
 *
 * `initial: server` の Output は Nuxt payload を経由できる serialize-safe / browser-safe な
 * representation であることを caller 側の contract とする。
 * `hasData` は current snapshot の存在だけを data !== undefined で導出する。
 * AsyncData の handler output / payload reuse policy や最新 lifecycle の判定は変更しない。
 */
export function createQueryExecution<Query, Output>(
    key: string,
    queryUseCase: QueryUseCase<Query, Output>,
    queryBuilder: QueryBuilder<Query>,
    options: QueryExecutionOptions = {},
): QueryExecution<Output> {

  const initial = options.initial ?? 'server'

  const asyncData = useAsyncData<Output, UseCaseErrorPayload | undefined>(
      key,
      async () => {
        try {
          return await queryUseCase.execute(queryBuilder())
        }
        catch (error) {
          // wrapper を先に生成し、log と AsyncData が同じ actual cause chain を観測する。
          const executionError = createExecutionError(error)
          ExecutionLogger.queryFailed(
              executionError,
              queryUseCase,
              key,
          )
          throw executionError
        }
      },
      {
        deep:      options.deep ?? false,
        lazy:      options.lazy ?? false,
        immediate: initial !== 'manual',
        server:    initial === 'server',
      },
  )

  const clear = asyncData.clear
  const data = asyncData.data as Ref<Output | undefined>
  const error = asyncData.error as Ref<Error | undefined>
  // Nuxtが所有する実行中Refをそのまま公開し、statusとの更新順序を変更しない。
  const isPending = asyncData.pending
  const status = asyncData.status as Ref<ExecutionStatus>

  const hasData = computed(() => data.value !== undefined)

  // error 更新時の同期 watcher ではまだ false の場合があるため、
  // error の存在ではなく status による lifecycle の判定として公開する。
  const isError = computed(
      () => status.value === ExecutionStatus.Error,
  )

  // AsyncData は data と status を別々に更新する。data 更新時の同期 watcher では
  // まだ false の場合があるため、data の利用可否ではなく lifecycle の判定として公開する。
  const isSuccess = computed(
      () => status.value === ExecutionStatus.Success,
  )

  const isIdle = computed(() => status.value === ExecutionStatus.Idle)

  // 表示用Errorは現在のError lifecycleからだけ導出する。AsyncDataの
  // error更新とstatus更新の順序や、元のError/causeは変更しない。
  const uiError = computed(() => {
    if (!isError.value) {
      return undefined
    }
    const failure = error.value
    return failure === undefined ? undefined : UiError.from(failure)
  })
  const uiErrorMessage = computed(() => uiError.value?.userMessage)

  const execute = async (): Promise<void> => {
    await asyncData.execute()
  }

  const refresh = async (): Promise<void> => {
    await asyncData.refresh()
  }

  /**
   * 呼び出し時のactive effect scopeへ同期的に登録する。
   * 初期観測とUiError変換はStandalone Watcherと共有し、独自の購読lifecycleを持たない。
   */
  function watch(watcher: QueryExecutionWatcher<Output>): WatchStopHandle {
    return watchQueryExecution(execution, watcher)
  }

  const execution: QueryExecution<Output> = {
    clear,
    data,
    error,
    uiError,
    uiErrorMessage,
    execute,
    key,
    hasData,
    isError,
    isIdle,
    isPending,
    isSuccess,
    refresh,
    status,
    watch,
  }

  return execution
}

const executionErrorMessage = 'QueryUseCase execution failed.'

/**
 * QueryUseCase Error を Nuxt AsyncData が安全に保持できる Error へ正規化する。
 */
function createExecutionError(
    error: unknown,
): ReturnType<typeof createError> {
  if (error instanceof UseCaseError) {
    return createError({
      cause:   error,
      data:    UseCaseErrorPayload.from(error),
      message: executionErrorMessage,
    })
  }

  return createError({
    cause:   error,
    message: executionErrorMessage,
  })
}
