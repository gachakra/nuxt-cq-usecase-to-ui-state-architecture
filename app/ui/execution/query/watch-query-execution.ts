import type { WatchStopHandle } from 'vue'
import { watch } from 'vue'
import type { QueryExecution } from '~/ui/execution/query/create-query-execution'

type QueryExecutionWatcher<Data, Failure extends Error> = {
  onDataUpdated?: (data: Data) => void
  onFailure?: (failure: Failure) => void
  onSettled?: () => void
  onStarted?: () => void
}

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
      { immediate: true },
    ),
    watch(execution.failure, (failure, previousFailure) => {
      if (failure !== undefined && failure !== previousFailure) {
        watcher.onFailure?.(failure)
      }
    }),
    watch(execution.status, (status, previousStatus) => {
      if (status === 'pending' && previousStatus !== 'pending') {
        watcher.onStarted?.()
      }
      if (
        previousStatus === 'pending'
        && (status === 'success' || status === 'error')
      ) {
        watcher.onSettled?.()
      }
    }),
  ]

  return () => stops.forEach(stop => stop())
}

