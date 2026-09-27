import { watch } from 'vue'
import type { WatchStopHandle } from 'vue'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/QueryExecutionWatcher'
import { UiError } from '~/framework/error/UiError'

/**
 * QueryExecution の reactive state を CQ 向け callback vocabulary へ構造化する。
 *
 * runtime を client-only に隠蔽しない。SSR でも client hydration でも通常の Vue `watch`
 * と同じように動作し、`onDataUpdated` は `immediate: true` により watcher 登録時点で
 * 既に利用可能な data も synchronization 対象にする。
 *
 * これにより SSR で取得した Query data から server-side Presentation state を初期化し、
 * hydration 時にも同じ data から client-side Presentation state を再構築できる。
 * browser-only UI operation は callback 側で `import.meta.client` 等を用いて guard する。
 *
 * Error は Execution 内では raw Error のまま保持し、UI boundary へ渡す直前に
 * `UiError.from()` で安全な表示用 Error へ変換する。
 */
export function watchQueryExecution<Data>(
  execution: QueryExecution<Data>,
  watcher: QueryExecutionWatcher<Data>,
): WatchStopHandle {

  const stopDataWatcher = watch(
    execution.data,
    (data, previousData) => {
      if (
        data !== undefined
        && data !== previousData
      ) {
        watcher.onDataUpdated?.(data)
      }
    },
    {
      flush: 'sync',
      immediate: true,
    },
  )

  const stopErrorWatcher = watch(
    execution.error,
    (error, previousError) => {
      if (
        error !== undefined
        && error !== previousError
      ) {
        watcher.onFailure?.(UiError.from(error))
      }
    },
    {
      flush: 'sync',
      immediate: true,
    },
  )

  return () => {
    stopDataWatcher()
    stopErrorWatcher()
  }
}
