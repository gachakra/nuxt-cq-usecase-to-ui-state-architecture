import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import { CommandExecutionCompletionType } from '~/framework/cq-execution/command/CommandExecution'
import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import { ExecutionLogger } from '~/framework/cq-execution/shared/ExecutionLogger'
import { UiError } from '~/framework/error/UiError'

/**
 * CommandExecution の success / failure に対する imperative reaction を定義する。
 *
 * `onSuccess` は各Commandの完了結果を受け取り、Form replacement、feedback、navigation等の
 * imperative UI operationへ接続できる。`onFailure` は `UiError.from()` で安全な
 * UI-facing Errorへ変換された値を受け取る。
 *
 * watcher自体はruntimeをclient-onlyにしない。DOM / focus / toast等のbrowser-only
 * operationはcallback利用側が`import.meta.client`等でguardする。
 *
 * loading / pending / statusはExecution Stateを宣言的に利用するため、
 * started / settled callbackはこのcontractに含めない。
 */
export interface CommandExecutionWatcher<Data> {

  readonly onSuccess?: (data: Data) => void

  readonly onFailure?: (error: UiError) => void
}

/**
 * 各Command invocationの完了eventをCQ向けcallback vocabularyへ構造化する。
 *
 * 共有statusがpendingのままでも、完了した実行ごとにcallbackを呼ぶ。
 * 同じOutputやError instanceでもeventは毎回新しく発行される。
 * failureのraw Errorはcallbackへ渡す直前に`UiError.from()`で変換する。
 *
 * `flush: 'sync'`により各完了をbatchingせず観測する。Query watcherと異なり
 * `immediate`を指定しないため、登録時の過去の完了は再通知しない。
 * callbackが定義されたreactionだけを個別にwatchする。
 * browser-only UI operationはcallback利用側で明示的にguardする。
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
        execution.completion,
        (event) => {

          if (event?.type !== CommandExecutionCompletionType.Success) {
            return
          }

          ExecutionLogger.commandReaction('success')
          onSuccess(event.data)
        },
        { flush: 'sync' },
      ),
    )
  }

  const onFailure = watcher.onFailure
  if (onFailure) {
    stops.push(
      watch(
        execution.completion,
        (event) => {

          if (event?.type !== CommandExecutionCompletionType.Failure) {
            return
          }

          const uiError = UiError.from(event.error)
          ExecutionLogger.commandReaction('failure')
          onFailure(uiError)
        },
        { flush: 'sync' },
      ),
    )
  }

  return () => {
    stops.forEach(stop => stop())
  }
}
