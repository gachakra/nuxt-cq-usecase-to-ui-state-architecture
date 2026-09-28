import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecutionWatcher } from '~/framework/cq-execution/command/CommandExecutionWatcher'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { UiError } from '~/framework/error/UiError'

/**
 * CommandExecution の完了 transition を CQ 向け callback vocabulary へ構造化する。
 *
 * Command は同じ data value や `undefined` を返すことがあるため、success は data identity ではなく
 * `pending -> success` transition から判定する。failure も `pending -> error` transition を
 * 観測し、raw Error を callback へ渡す直前に `UiError.from()` で安全な UI Error へ変換する。
 *
 * runtime は隠蔽しない。browser-only UI operation は callback 利用側で明示的に guard する。
 */
export function watchCommandExecution<Data, Input>(
  execution: CommandExecution<Data, Input>,
  watcher: CommandExecutionWatcher<Data>,
): WatchStopHandle {

  return watch(
    execution.status,
    (status, previousStatus) => {
      if (previousStatus !== ExecutionStatus.Pending) {
        return
      }

      if (status === ExecutionStatus.Success) {
        watcher.onSuccess?.(execution.data.value as Data)
        return
      }

      if (status === ExecutionStatus.Error) {
        const error = execution.error.value

        if (error !== undefined) {
          watcher.onFailure?.(UiError.from(error))
        }
      }
    },
    { flush: 'sync' },
  )
}
