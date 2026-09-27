import type { Ref } from 'vue'

import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * QueryUseCase の imperative な実行結果を、Vue / Nuxt UI が参照できる Reactive State として表す。
 *
 * `data` と `error` は UseCase の Output / Error を Presentation 変換せずそのまま保持する。
 * ViewModel / Form / UiError への変換は CQ Execution の責務ではなく、UI boundary 側で行う。
 *
 * Query は Nuxt AsyncData を backing mechanism とするため、CommandExecution と異なり `refresh`
 * を公開する。loading 表示等は `pending` / `status` から宣言的に導出し、別 ref へ mirror しない。
 */
export interface QueryExecution<Data> {

  clear(): void

  readonly data: Ref<Data | undefined>

  readonly error: Ref<Error | undefined>

  execute(): Promise<void>

  readonly pending: Ref<boolean>

  refresh(): Promise<void>

  readonly status: Ref<ExecutionStatus>
}
