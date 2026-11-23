import type { ComputedRef, Ref, WatchStopHandle } from 'vue'

import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/watchQueryExecution'
import type { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import type { UiError } from '~/framework/error/UiError'

/**
 * QueryUseCase の imperative な実行結果を、Vue / Nuxt UI が参照できる Reactive State として表す。
 *
 * `data` は UseCase Output を Presentation 変換せずそのまま保持する。
 * `undefined` は利用可能なOutputがない状態を表す。default値を指定していない現在のAsyncDataでは、
 * 次の場合に`undefined`となる。
 *
 * - cacheがない状態でQueryExecutionを生成してから、最初のQueryが成功するまで
 * - `initial: manual`で生成してから、`execute()` / `refresh()`が成功するまで
 * - Queryが失敗し、AsyncDataがdataをdefault値へ戻したとき
 * - `clear()`またはNuxtによるpurgeがdataをdefault値へ戻したとき
 * - UseCaseがcontractに反して`undefined`を返したとき
 *
 * refresh開始時やrequest中断時は、それだけを理由に既存dataを`undefined`へ戻さない。
 *
 * `null` は未取得状態を表さない。UseCase Outputの型が`null`を含む場合は正しいdataとして保持する。
 * UseCaseが`undefined`を正しいOutputとして返す設計は、この未取得状態と区別できないため扱わない。
 *
 * `error` は CommandExecution と異なり、Nuxt AsyncData の Error normalization boundary を通る。
 * 同一 runtime では normalized Error の cause から original Error を辿れるが、SSR hydration を
 * 越える contract は Error.data に格納された browser-safe information のみとする。
 *
 * ViewModel / Form / UiError への変換は QueryExecution 自体の責務ではなく、UI boundary 側で行う。
 * Query は Nuxt AsyncData を backing mechanism とするため、CommandExecution と異なり `refresh`
 * を公開する。loading 表示等は `isPending` / `status` から宣言的に導出し、別 ref へ mirror しない。
 * `key` は AsyncData identity と同じ値を保持し、watcher callback の log context 等に利用できる。
 */
export interface QueryExecution<Data> {

  /**
   * 実行中のrequestを中断し、data / errorをdefault値、statusをidleへ戻す。
   */
  clear(): void

  /**
   * 最後に利用可能になったUseCase Output。
   *
   * Outputがない状態は`undefined`で表し、`null`はData型に含まれる場合に正しい値として保持する。
   */
  readonly data: Ref<Data | undefined>

  /**
   * Nuxt AsyncDataのnormalization boundaryを通った最新のQuery Error。
   *
   * Errorが発生していない状態、成功後、clear後は`undefined`となる。
   */
  readonly error: Ref<Error | undefined>

  /**
   * 最新のQuery lifecycleがErrorの場合だけ公開する、UI表示に安全なError。
   *
   * errorから導出するread-only projection。再取得中に過去のerrorが残っていても
   * isErrorがfalseならundefinedとし、Nuxt/H3 normalizationやcauseを変更しない。
   */
  readonly uiError: ComputedRef<UiError | undefined>

  /**
   * uiError.userMessageを表示用に投影する。独立したError履歴やfeedback寿命は持たない。
   */
  readonly uiErrorMessage: ComputedRef<string | undefined>

  /**
   * Queryを明示的に実行する。
   *
   * `initial: manual`での初回実行を含め、現在のquery builderからInputを生成する。
   */
  execute(): Promise<void>

  /**
   * Nuxt AsyncDataのidentityとして使用するkey。
   *
   * watcherやlogでQuery Executionを識別するcontextとしても利用できる。
   */
  readonly key: string

  /**
   * 現在の data snapshot が undefined 以外かを表す Reactive State。
   *
   * Data 型に含まれる null / false / 0 / 空文字も存在する値として扱う。
   * retained data がある再取得中は true、failure / clear で data が undefined になれば false。
   * isSuccess は最新 lifecycle の判定であり、この値とは独立する。data 更新時の同期
   * watcher では true と isSuccess = false が両立する。
   * freshness、Form の取得元履歴・妥当性、編集・保存の許可は保証しない。
   */
  readonly hasData: ComputedRef<boolean>

  /**
   * 最新のQuery lifecycleがerrorかをstatusから導出したReactive State。
   *
   * error の存在を表す判定ではない。再取得中は前回の error があっても false となる。
   * Nuxt AsyncData は error 更新後に status を error にするため、`flush: 'sync'` の
   * `watchQueryExecution.onFailure` 内では、新しい error を受け取っていてもまだ
   * false の場合がある。failure reaction は callback の error を根拠とし、
   * isError を追加条件にしない。
   */
  readonly isError: ComputedRef<boolean>

  /**
   * 現在のstatusがidleかを表す。manual初期状態やclear後もtrueとなる。
   * 一度も実行していないという履歴や、dataの欠損を意味しない。
   */
  readonly isIdle: ComputedRef<boolean>

  /**
   * 最新のQuery lifecycleがsuccessかをstatusから導出したReactive State。
   *
   * data の利用可否を表す判定ではない。再取得中は既存 data があっても false となる。
   * Nuxt AsyncData は data 更新後に status を success にするため、`flush: 'sync'` の
   * `watchQueryExecution.onDataUpdated` 内では、新しい data を受け取っていてもまだ
   * false の場合がある。Form / ViewModel の同期は callback の data を根拠とし、
   * isSuccess を追加条件にしない。
   */
  readonly isSuccess: ComputedRef<boolean>

  /**
   * Query requestが実行中かを表すReactive State。
   * Nuxt AsyncDataのpending Refをそのまま公開し、status等との更新順序を変更しない。
   */
  readonly isPending: Ref<boolean>

  /**
   * 同じkeyのQueryを再実行する。
   *
   * 実行時点のquery builderからInputを生成し直す。
   */
  refresh(): Promise<void>

  /**
   * Query lifecycleのidle / pending / success / errorを表すReactive State。
   */
  readonly status: Ref<ExecutionStatus>

  /**
   * current runtimeのdata / errorを初期観測を含めて同期する。
   *
   * watchQueryExecutionへ同期的に委譲し、SSR / hydrationとUiError変換の意味を保つ。
   * 購読は呼び出し時のactive effect scopeに属し、生成元scopeへ固定しない。
   * scope外ではcallerが返されたstopで解除する。各呼び出しは独立した購読となる。
   * Form / ViewModelの同期はSSRでも行い、browser-only operationだけをcallback側でguardする。
   */
  watch(watcher: QueryExecutionWatcher<Data>): WatchStopHandle
}
