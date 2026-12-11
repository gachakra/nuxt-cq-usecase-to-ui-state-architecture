import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanStatus'
import type { TravelPlanTemporalStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanTemporalStatus'

const labels: Readonly<Record<TravelPlanTemporalStatus, string>> = {
  [TravelPlanStatus.Temporal.Upcoming]: '今後',
  [TravelPlanStatus.Temporal.Ongoing]: '期間中',
  [TravelPlanStatus.Temporal.Past]: '過去',
}

/**
 * プラン概要と詳細で、予定期間の分類を同じ日本語ラベルとして表示する。
 * 実際に旅行中かどうかを断定するラベルにはしない。
 */
export function formatTravelPlanTemporalStatus(status: TravelPlanTemporalStatus): string {
  return labels[status]
}
