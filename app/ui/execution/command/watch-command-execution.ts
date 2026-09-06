import type { WatchStopHandle } from 'vue'
import { watch } from 'vue'
import type { CommandExecution } from '~/ui/execution/command/create-command-execution'

type CommandExecutionWatcher<Data, Failure extends Error> = {
  onFailure?: (failure: Failure) => void
  onSettled?: () => void
  onStarted?: () => void
  onSuccess?: (data: Data) => void
}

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

