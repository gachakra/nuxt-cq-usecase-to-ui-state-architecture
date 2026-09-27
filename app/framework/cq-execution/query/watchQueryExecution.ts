import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/QueryExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * Observes client-side QueryExecution transitions solely for imperative UI
 * effects such as focus, toast display, or synchronization with another UI
 * control.
 *
 * SSR execution and already-hydrated state do not produce callbacks. A
 * callback is emitted from an observed pending -> success/error transition,
 * not from the identity of the data or failure value.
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
