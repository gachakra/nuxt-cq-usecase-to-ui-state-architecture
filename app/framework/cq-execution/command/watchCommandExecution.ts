import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecutionWatcher } from '~/framework/cq-execution/command/CommandExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * Observes client-side CommandExecution transitions for imperative UI effects
 * only.
 *
 * Callbacks are emitted from observed pending -> success/error transitions,
 * so one completed execution produces one success/failure reaction even when
 * consecutive executions resolve to the same value.
 */
export function watchCommandExecution<Data, Failure extends Error>(
  execution: CommandExecution<Data, Failure, unknown, unknown>,
  watcher: CommandExecutionWatcher<Data, Failure>,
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
        watcher.onSuccess?.(execution.data.value as Data)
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
