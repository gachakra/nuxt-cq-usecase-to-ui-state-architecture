import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/QueryExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * Observes a QueryExecution solely for imperative UI effects such as focus,
 * toast display, or synchronization with another UI control.
 */
export function watchQueryExecution<Data, Failure extends Error>(
  execution: QueryExecution<Data, Failure, unknown>,
  watcher: QueryExecutionWatcher<Data, Failure>,
): WatchStopHandle {

  const stops = [
    watch(
      execution.data,
      (data, previousData) => {
        if (data !== undefined && data !== previousData) {
          watcher.onDataUpdated?.(data)
        }
      },
      {
        flush: 'sync',
        immediate: true,
      },
    ),
    watch(execution.failure, (failure, previousFailure) => {
      if (failure !== undefined && failure !== previousFailure) {
        watcher.onFailure?.(failure)
      }
    }),
    watch(execution.status, (status, previousStatus) => {
      if (
        status === ExecutionStatus.Pending
        && previousStatus !== ExecutionStatus.Pending
      ) {
        watcher.onStarted?.()
      }

      if (
        previousStatus === ExecutionStatus.Pending
        && (status === ExecutionStatus.Success || status === ExecutionStatus.Error)
      ) {
        watcher.onSettled?.()
      }
    }),
  ]

  return () => stops.forEach(stop => stop())
}
