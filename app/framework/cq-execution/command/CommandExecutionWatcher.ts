import type { UiError } from '~/framework/error/UiError'

/**
 * CommandExecution の success / failure に対する imperative reaction を定義する。
 *
 * `onSuccess` は Command の完了結果を受け取り、Form replacement、notice、navigation 等の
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

  readonly onFailure?: (error: UiError) => void

  readonly onSuccess?: (data: Data) => void
}
