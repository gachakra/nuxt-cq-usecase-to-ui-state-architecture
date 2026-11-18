import { HeaderNavigationDestination } from './HeaderNavigationDestination'
import { TrackingEvent } from './TrackingEvent'

/**
 * UI が観測した操作を記録する目的別 API。
 * 計測は best-effort で行い、元の操作や完了時の UI 反応は記録結果に依存しない。
 */
export interface Tracking {

  /** 入力と操作可否の検証を通過し、作成 Command を実行する試行。 */
  planCreateRequested(): void

  /** UI が観測した個別の作成 Command の成功。Server 側の全作成を表すものではない。 */
  planCreateSucceeded(): void

  /** 作成フォームで訪問予定を追加した操作（保存確定ではない）。 */
  planCreateVisitAdded(): void

  /** 共通Headerメニューのクリックを行き先別に記録する。遷移完了や画面閲覧は含まない。 */
  headerNavigationClicked(destination: HeaderNavigationDestination): void

  /**
   * Clientで利用可能な場所一覧Query dataを観測した。
   * Hydration時の既存data観測を含み得るため、取得成功・画面閲覧の件数ではない。
   */
  placeListDataObserved(): void
}

const headerNavigationEvents = {
    [HeaderNavigationDestination.Home]:           TrackingEvent.HeaderHomeClicked,
    [HeaderNavigationDestination.TravelPlanList]: TrackingEvent.HeaderTravelPlanListClicked,
    [HeaderNavigationDestination.PlaceList]:      TrackingEvent.HeaderPlaceListClicked,
} as const satisfies Record<HeaderNavigationDestination, TrackingEvent>

/** Tracking が記録先に委ねる契約。非同期記録の失敗は返却する Promise で通知する。 */
export interface TrackingAdapter {
  record(event: TrackingEvent): void | Promise<void>
}

/**
 * 同期・非同期の記録失敗を隔離する。送信状況の通知や再試行は行わない。
 */
export function createTracking(adapter: TrackingAdapter): Tracking {

  function record(event: TrackingEvent): void {
    try {
      void Promise.resolve(adapter.record(event)).catch(() => {
        // 記録の失敗は元の操作や UI 反応に伝播させない。
      })
    }
    catch {
      // SDK 初期化や同期送信等による例外もここで隔離する。
    }
  }

  return {
      planCreateRequested:     () => record(TrackingEvent.PlanCreateRequested),
      planCreateSucceeded:     () => record(TrackingEvent.PlanCreateSucceeded),
      planCreateVisitAdded:    () => record(TrackingEvent.PlanCreateVisitAdded),
      headerNavigationClicked: destination => record(headerNavigationEvents[destination]),
      placeListDataObserved:   () => record(TrackingEvent.PlaceListDataObserved),
  }
}
