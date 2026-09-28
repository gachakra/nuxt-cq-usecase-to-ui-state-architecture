import type { Ref } from 'vue'

import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

/**
 * QueryUseCase の imperative な実行結果を、Vue / Nuxt UI が参照できる Reactive State として表す。
 *
 * `data` は UseCase Output を Presentation 変換せずそのまま保持する。
 *
 * `error` は CommandExecution と異なり、Nuxt AsyncData の Error normalization boundary を通る。
 * 同一 runtime では normalized Error の cause から original Error を辿れるが、SSR hydration を
 * 越える contract は Error.data に格納された browser-safe information のみとする。
 *
 * ViewModel / Form / UiError への変換は QueryExecution 自体の責務ではなく、UI boundary 側で行う。
 * Query は Nuxt AsyncData を backing mechanism とするため、CommandExecution と異なり `refresh`
 * を公開する。loading 表示等は `pending` / `status` から宣言的に導出し、別 ref へ mirror しない。
 * `key` は AsyncData identity と同じ値を保持し、watcher callback の log context 等に利用できる。
 */
export interface QueryExecution<Data> {

  clear(): void

  readonly data: Ref<Data | undefined>

  readonly error: Ref<Error | undefined>

  execute(): Promise<void>

  readonly key: string

  readonly pending: Ref<boolean>

  refresh(): Promise<void>

  readonly status: Ref<ExecutionStatus>
}
