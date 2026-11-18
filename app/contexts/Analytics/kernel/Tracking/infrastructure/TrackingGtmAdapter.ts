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
    [TrackingEvent.PlanCreateRequested]:         'plan_create_requested',
    [TrackingEvent.PlanCreateSucceeded]:         'plan_create_succeeded',
    [TrackingEvent.PlanCreateVisitAdded]:        'plan_create_visit_added',
    [TrackingEvent.HeaderHomeClicked]:           'header_home_clicked',
    [TrackingEvent.HeaderTravelPlanListClicked]: 'header_travel_plan_list_clicked',
    [TrackingEvent.HeaderPlaceListClicked]:      'header_place_list_clicked',
    [TrackingEvent.PlaceListDataObserved]:       'place_list_data_observed',
} as const satisfies Record<TrackingEvent, string>

/**
 * Client pluginから任意選択できるGTM DataLayer Adapter。
 *
 * Client pluginが既存dataLayerと同意判定を注入する。現時点の同意判定は
 * ローカル開発のデモに限定し、本番は常に不許可とする。実際の
 * GTM Containerの読み込み、Tag/Trigger/Consent Modeは別要件。
 * 未同意時はpushしない。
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
