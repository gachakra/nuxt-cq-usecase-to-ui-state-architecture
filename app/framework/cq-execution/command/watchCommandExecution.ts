import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecutionWatcher } from '~/framework/cq-execution/command/CommandExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * CommandExecution の client-side state transition を監視し、imperative な UI operation へ接続する。
 *
 * callback は data / failure の値変化そのものではなく、観測した
 * `pending -> success` / `pending -> error` transition を基準に発火する。
 * そのため、連続する Command が同じ値を返した場合でも、各 execution の完了を独立した reaction
 * として扱える。
 *
 * SSR 中は watcher を登録しない。CommandExecution の reactive state は declarative UI から直接参照し、
 * この API では toast、navigation、modal close 等の imperative operation のみを扱う。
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
