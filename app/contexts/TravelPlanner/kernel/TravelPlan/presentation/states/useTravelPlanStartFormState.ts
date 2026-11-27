import { useState } from '#imports'

import { TravelPlanStartForm } from '../view-models/TravelPlanStartForm'

/**
 * 旅行プランの作成開始に使用する Context-specific Presentation State。
 *
 * 同じ Nuxt App instance 内の呼び出しは同じ State identity を共有する。
 * SSR request 間では隔離し、初回 Hydration は SSR の State を引き継ぐ。
 * SPA で Home を離れて再訪しても選択を保持するが、ブラウザのリロードでは初期化する。
 * URL や Storage との継続的な同期・永続化は行わない。
 *
 * Home は入力を所有し、Create への初期値の引き継ぎは Page の Navigation が担当する。
 * Create / Edit の編集 Form はこの State と共有せず、作成の中止・失敗では選択を保持する。
 * 作成成功時の reset は Create Page が TravelPlanStartForm.new() で明示的に行う。
 *
 * useState の共有機構を利用するが、意味上は App-wide Store ではない。
 * Widget 自身はこの State を取得せず、caller の props / events によって接続する。
 */
export function useTravelPlanStartFormState() {

  return useState<TravelPlanStartForm>(
      'travel-plan:start-form',
      () => TravelPlanStartForm.new(),
  )
}
