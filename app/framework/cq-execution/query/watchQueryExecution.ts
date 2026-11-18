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
 * 初期観測や clear / failure による更新でも、data が `undefined` なら通知せず、
 * UseCase Output の型に含まれる `null` は正しい data として通知する。
 *
 * `onFailure` は raw Execution Error を直接公開せず、`UiError.from()` を通した安全な
 * UI-facing Error を受け取る。DOM / focus / toast 等の browser-only operation を行う場合は、
 * callback 利用側が `import.meta.client` 等で runtime を明示的に guard する。
 *
 * `isPending` / `status` は Execution State から宣言的に利用するため、
 * started / settled callback はこの contract に含めない。
 */
export interface QueryExecutionWatcher<Data> {

  /**
   * 現在利用できる data を同期する。Query invocation の成功完了通知ではない。
   *
   * 現在の Nuxt AsyncData は data 更新後に error を解除し、status を success にする。
   * `flush: 'sync'` の callback は data 更新時点で呼ばれるため、callback 内では
   * status が pending、isSuccess が false、error が前回の値のままの可能性がある。
   * Form / ViewModel への反映可否は引数の data と編集方針で判断し、isSuccess 等を
   * data が利用可能かどうかの追加条件にしない。
   *
   * 登録時の既存 data（SSR / hydration を含む）も対象とする。同じ参照の再代入等で
   * data の変更が観測されなければ通知されないため、各再取得の完了通知には使わない。
   */
  readonly onDataUpdated?: (data: Data) => void

  /**
   * 観測した Query error を安全な UiError へ変換して渡す。
   *
   * Nuxt AsyncData は error 更新後に status を error にする。`flush: 'sync'` の
   * callback 内では status が pending、isError が false の場合があるため、
   * 受け取った error を failure reaction の根拠とし、isError を追加条件にしない。
   * 登録時の既存 error（SSR / hydration を含む）も通知対象とする。
   */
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
 * Query の data / error / status は一括では更新されない。`onDataUpdated` / `onFailure` 内で
 * 対応する success / error status や isSuccess / isError は保証せず、
 * callback が受け取った data / error を同期・reaction の根拠とする。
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
        watch(execution.data,
            (data) => {
              // undefinedは未取得state。Outputとしてのnullは通知対象。
              if (data === undefined) {
                return
              }

              ExecutionLogger.queryReaction(execution.key, 'dataUpdated')
              onDataUpdated(data)
            },
            {
                flush:     'sync',
                immediate: true,
            },
        ),
    )
  }

  const onFailure = watcher.onFailure
  if (onFailure) {
    stops.push(
        watch(execution.error,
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
                flush:     'sync',
                immediate: true,
            },
        ),
    )
  }

  return () => {
    stops.forEach(stop => stop())
  }
}
