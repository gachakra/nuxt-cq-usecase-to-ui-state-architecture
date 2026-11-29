import type { ComputedRef, WatchStopHandle } from 'vue'

import type { CommandExecution } from '~/framework/cq-execution/command/CommandExecution'
import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { UiError } from '~/framework/error/UiError'

// 実行せず型検査する。通知引数と公開範囲を固定し、旧APIや未採用overloadの再導入を防ぐ。
function assertExecutionApi(
    query: QueryExecution<string | null>,
    command: CommandExecution<void, [title: string]>,
): void {

  const queryStop: WatchStopHandle = query.watch({
    onDataUpdated(data) {
      const value: string | null = data
      void value
    },
    onFailure(error) {
      const uiError: UiError = error
      void uiError
    },
  })
  const commandStop: WatchStopHandle = command.watch({
    onSuccess(data) {
      const value: void = data
      void value
    },
  })
  const count: ComputedRef<number> = command.pendingCount
  const queryUiError: ComputedRef<UiError | undefined> = query.uiError
  const commandUiError: ComputedRef<UiError | undefined> = command.uiError
  const queryUiErrorMessage: ComputedRef<string | undefined> = query.uiErrorMessage
  const commandUiErrorMessage: ComputedRef<string | undefined> = command.uiErrorMessage
  void [queryStop, commandStop, count, queryUiError, commandUiError, queryUiErrorMessage, commandUiErrorMessage]

  // @ts-expect-error UI Errorのcomputed projectionは外部から変更できない。
  query.uiError.value = undefined
  // @ts-expect-error UI Error Messageもread-only。
  command.uiErrorMessage.value = undefined

  // @ts-expect-error Queryへ形式的な件数は追加しない。
  void query.pendingCount
  // @ts-expect-error hasErrorはsnapshot presenceとしても今回のAPIには追加しない。
  void query.hasError
  // @ts-expect-error 改名前のpending aliasは公開しない。
  void query.pending
  // @ts-expect-error 改名前のhasSucceeded aliasは公開しない。
  void query.hasSucceeded
  // @ts-expect-error 改名前のhasFailed aliasは公開しない。
  void command.hasFailed
  // @ts-expect-error 引数なしwatch overloadは追加しない。
  query.watch()
  // @ts-expect-error 引数なしwatch overloadは追加しない。
  command.watch()
  // @ts-expect-error 未完了件数は外部から書き換えられない。
  command.pendingCount.value = 0
}

void assertExecutionApi
