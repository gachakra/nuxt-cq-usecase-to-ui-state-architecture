import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/QueryExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * QueryExecution の client-side state transition を監視し、imperative な UI operation へ接続する。
 *
 * template / computed で導出できる表示 state を複製するための API ではなく、toast、focus、
 * navigation、modal close など、state transition を契機として一度だけ実行したい UI operation
 * のために存在する。
 *
 * SSR 中は watcher 自体を登録せず、hydration 済みの initial data も callback event として扱わない。
 * callback は data / failure の object identity ではなく、観測した
 * `pending -> success` / `pending -> error` transition を基準に発火する。
 *
 * このため、同じ data value が連続して返る refresh であっても、別 execution として transition が
 * 発生すれば、それぞれ独立した UI reaction として扱える。
 */
export function watchQueryExecution<Data, Failure extends Error>(
  execution: QueryExecution<Data, Failure, unknown>,
  watcher: QueryExecutionWatcher<Data, Failure>,
): WatchStopHandle {

  if (typeof window === 'undefined') {
    return () => undefined
  }

  return watch(
    execution.status,
    (status, previousStatus) => {
      if (
        status === ExecutionStatus.Pending
        && previousStatus !== ExecutionStatus.Pending
      ) {
        watcher.onStarted?.()
        return
      }

      if (previousStatus !== ExecutionStatus.Pending) {
        return
      }

      if (status === ExecutionStatus.Success) {
        watcher.onDataUpdated?.(execution.data.value as Data)
        watcher.onSettled?.()
        return
      }

      if (status === ExecutionStatus.Error) {
        const failure = execution.failure.value

        if (failure !== undefined) {
          watcher.onFailure?.(failure)
        }

        watcher.onSettled?.()
      }
    },
    { flush: 'sync' },
  )
}
