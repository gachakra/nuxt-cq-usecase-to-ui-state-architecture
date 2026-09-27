import type { UiError } from '~/framework/error/UiError'

/**
 * QueryExecution の data / failure observation を CQ 向けの callback vocabulary で表す。
 *
 * `onDataUpdated` は data synchronization hook であり、SSR 中や client hydration 時を含め、
 * watcher を登録した runtime で利用可能な data を観測したときに呼ばれ得る。
 * Form / ViewModel への imperative な adaptation はここで行ってよい。
 *
 * `onFailure` は raw Execution Error を直接公開せず、`UiError.from()` を通した安全な
 * UI-facing Error を受け取る。DOM / focus / toast 等の browser-only operation を行う場合は、
 * callback 利用側が `import.meta.client` 等で runtime を明示的に guard する。
 *
 * `pending` / `status` は Execution State から宣言的に利用するため、
 * started / settled callback はこの contract に含めない。
 */
export interface QueryExecutionWatcher<Data> {

  readonly onDataUpdated?: (data: Data) => void

  readonly onFailure?: (error: UiError) => void
}
