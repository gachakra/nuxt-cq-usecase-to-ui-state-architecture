import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { UiError } from '~/framework/error/UiError'

/**
 * CommandExecution の success / failure に対する imperative reaction を定義する。
 *
 * `onSuccess` は Command の完了結果を受け取り、Form replacement、feedback、navigation 等の
 * imperative UI operation へ接続できる。`onFailure` は `UiError.from()` で安全な
 * UI-facing Error へ変換された値を受け取る。
 *
 * watcher 自体は runtime を client-only にしない。DOM / focus / toast 等の browser-only
 * operation は callback 利用側が `import.meta.client` 等で guard する。
 *
 * loading / pending / status は Execution State を宣言的に利用するため、
 * started / settled callback はこの contract に含めない。
 */
export interface CommandExecutionWatcher<Data> {

  readonly onSuccess?: (data: Data) => void

  readonly onFailure?: (error: UiError) => void
}

/**
 * CommandExecution の完了状態を CQ 向け callback vocabulary へ構造化する。
 *
 * Command は同じ data value や `undefined` を返すことがあるため、success は data identity ではなく
 * status state の更新を観測し、`success` へ入ったときに反応する。failure は terminal な
 * `error` status の設定後に error state の更新を観測し、raw Error を callback へ渡す直前に
 * `UiError.from()` で安全な UI Error へ変換する。
 *
 * 正規のCommand実行は実行ごとに`pending -> success`と遷移する。
 * `triggerRef(execution.status)`は同じ`success` stateを強制的に再通知するだけで、
 * 新しいCommand完了ではないため`onSuccess`を再実行しない。
 *
 * `flush: 'sync'` で完了時の status / error 更新を batching せずに観測する。
 * Query watcher と異なり `immediate` を指定しないのは、登録済みの state を初期同期する
 * ためではなく、登録後に起きた Command の完了 transition だけへ反応するためである。
 *
 * callback が定義された reaction だけを個別に watch する。
 *
 * runtime は隠蔽しない。browser-only UI operation は callback 利用側で明示的に guard する。
 */
export function watchCommandExecution<Data, Inputs extends unknown[]>(
  execution: CommandExecution<Data, Inputs>,
  watcher: CommandExecutionWatcher<Data>,
): WatchStopHandle {

  const stops: WatchStopHandle[] = []

  const onSuccess = watcher.onSuccess
  if (onSuccess) {
    stops.push(
      watch(
        execution.status,
        (status, previousStatus) => {

          if (previousStatus !== ExecutionStatus.Pending // triggerRefによるsuccess -> success遷移を検知しない
            || status !== ExecutionStatus.Success) {
            return
          }

          onSuccess(execution.data.value as Data)
        },
        { flush: 'sync' },
      ),
    )
  }

  const onFailure = watcher.onFailure
  if (onFailure) {
    stops.push(
      watch(
        execution.error,
        (error) => {

          // execute開始時やclearでErrorがない更新はfailureとして通知しない。
          if (!error) {
            return
          }

          onFailure(UiError.from(error))
        },
        { flush: 'sync' },
      ),
    )
  }

  return () => {
    stops.forEach(stop => stop())
  }
}
