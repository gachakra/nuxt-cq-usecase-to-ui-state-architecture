import { TravelPlanArchiveStatus } from './TravelPlanArchiveStatus'
import { TravelPlanTemporalStatus } from './TravelPlanTemporalStatus'

/**
 * TravelPlan の独立した状態軸を名前で参照する入口。
 * 個々の分類・値は各 Concept が所有し、集約はプランの状態値を保持しない。
 */
export const TravelPlanStatus = {
  Temporal: TravelPlanTemporalStatus,
  Archive:  TravelPlanArchiveStatus,
} as const
