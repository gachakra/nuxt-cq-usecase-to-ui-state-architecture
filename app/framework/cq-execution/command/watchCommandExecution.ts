import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecutionWatcher } from '~/framework/cq-execution/command/CommandExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * Observes a CommandExecution for imperative UI effects only.
 */
export function watchCommandExecution<Data, Failure extends Error>(
  execution: CommandExecution<Data, Failure, unknown, unknown>,
  watcher: CommandExecutionWatcher<Data, Failure>,
): WatchStopHandle {

  const stops = [
    watch(execution.data, (data, previousData) => {
      if (data !== undefined && data !== previousData) {
        watcher.onSuccess?.(data)
      }
    }),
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
