import type { TrackingAdapter } from '../Tracking'
import { TrackingEvent } from '../TrackingEvent'

/**
 * GTMのdataLayerへ渡す最小の境界。
 *
 * Arrayのpush(...)と互換な契約に限定し、Analyticsの内部Eventを
 * GTM/GA4用のEvent名へ適応する。windowやGTM SDKへの依存は持たない。
 */
export interface GtmDataLayer {
  push(message: Readonly<{ event: string }>): unknown
}

/**
 * Analytics内部の意味をGTM Custom Eventの名前へ変換する。
 * ここでのsnake_caseはGA4への転送を想定した命名であり、
 * dataLayerへのpushだけではGA4へ送信されない。
 */
const gtmEventNames = {
    [TrackingEvent.PlanCreateRequested]:  'plan_create_requested',
    [TrackingEvent.PlanCreateSucceeded]:  'plan_create_succeeded',
    [TrackingEvent.PlanCreateVisitAdded]: 'plan_create_visit_added',
    [TrackingEvent.PlaceListLinkClicked]:  'place_list_link_clicked',
    [TrackingEvent.PlaceListDataObserved]: 'place_list_data_observed',
} as const satisfies Record<TrackingEvent, string>

/**
 * GTM Adapterの非接続サンプル。
 *
 * 本番のtracking.client.tsは引き続きInMemoryAdapterを登録する。
 * 実利用時はGTMの初期化済みdataLayerと、現在の同意状態を判定する
 * 関数をComposition Rootから渡し、Tag/TriggerとGoogle Consent Mode
 * の設計を別途確定すること。未同意時はpushしない。
 *
 * Adapterが投げた例外は上位のcreateTracking()が隔離する。
 */
export class TrackingGtmAdapter implements TrackingAdapter {

  constructor(
    private readonly dataLayer: GtmDataLayer,
    private readonly isTrackingAllowed: () => boolean,
  ) {}

  record(event: TrackingEvent): void {
    if (!this.isTrackingAllowed()) {
      return
    }
    this.dataLayer.push({ event: gtmEventNames[event] })
  }
}
