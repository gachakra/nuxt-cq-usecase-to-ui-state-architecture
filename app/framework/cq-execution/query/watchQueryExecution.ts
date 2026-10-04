import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import { ExecutionLogger } from '~/framework/cq-execution/shared/ExecutionLogger'
import { UiError } from '~/framework/error/UiError'

/**
 * QueryExecution の data / failure observation を CQ 向けの callback vocabulary で表す。
 *
 * `onDataUpdated` は data synchronization hook であり、SSR 中や client hydration 時を含め、
 * watcher を登録した runtime で利用可能な data を観測したときに呼ばれ得る。
 * Form / ViewModel への imperative な adaptation はここで行ってよい。
 * `immediate: true` による初期観測やclear / failureでdataが`undefined`になった更新は通知せず、
 * UseCase Outputの型に含まれる`null`は正しいdataとして通知する。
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

/**
 * QueryExecution の reactive state を CQ 向け callback vocabulary へ構造化する。
 *
 * runtime を client-only に隠蔽しない。SSR でも client hydration でも通常の Vue `watch`
 * と同じように動作し、`onDataUpdated` は `immediate: true` により watcher 登録時点で
 * 既に利用可能な data も synchronization 対象にする。
 *
 * `flush: 'sync'` は SSR 中に Query data / error が更新された時点で通知する。
 * `immediate: true` は browser で登録する前に Nuxt payload から復元された
 * data / error も通知する。登録時に値が `undefined` なら callback は guard で終了する。
 *
 * これにより SSR で取得した Query data から server-side Presentation state を初期化し、
 * hydration 時にも同じ data から client-side Presentation state を再構築できる。
 * browser-only UI operation は callback 側で `import.meta.client` 等を用いて guard する。
 *
 * QueryExecution.error は Nuxt / H3 normalization boundary を通った Error を保持する。
 * same runtime では cause から original Error を辿れるが、SSR hydration を越える public
 * contract は validated error.data の browser-safe payload のみとする。
 *
 * watcher は UI boundary へ渡す直前に `UiError.from()` を適用し、direct UseCaseError と
 * Nuxt/H3-normalized Query Error の両方を安全な表示用 Error へ正規化する。
 */
export function watchQueryExecution<Data>(
  execution: QueryExecution<Data>,
  watcher: QueryExecutionWatcher<Data>,
): WatchStopHandle {

  const stops: WatchStopHandle[] = []

  const onDataUpdated = watcher.onDataUpdated
  if (onDataUpdated) {
    stops.push(
      watch(
        execution.data,
        (data) => {

          // undefinedは未取得state。Outputとしてのnullは通知対象。
          if (data === undefined) {
            return
          }

          ExecutionLogger.queryReaction(execution.key, 'dataUpdated')
          onDataUpdated(data)
        },
        {
          flush: 'sync',
          immediate: true,
        },
      ),
    )
  }

  const onFailure = watcher.onFailure
  if (onFailure) {
    stops.push(
      watch(
        execution.error,
        (error) => {

          // 初期状態やclear / successでErrorがない更新はfailureとして通知しない。
          if (!error) {
            return
          }

          const uiError = UiError.from(error)
          ExecutionLogger.queryReaction(execution.key, 'failure')
          onFailure(uiError)
        },
        {
          flush: 'sync',
          immediate: true,
        },
      ),
    )
  }

  return () => {
    stops.forEach(stop => stop())
  }
}
