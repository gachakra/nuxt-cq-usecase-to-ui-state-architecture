import type { TravelPlanTemporalStatus } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanTemporalStatus'
import type { TravelPlanArchiveStatus } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanArchiveStatus'
import { TravelPlanStatus } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanStatus'

const temporal: TravelPlanTemporalStatus = TravelPlanStatus.Temporal.from({ startDate: '2026-11-02', endDate: undefined }, '2026-11-01')
const archive: TravelPlanArchiveStatus = TravelPlanStatus.Archive.Archived

// @ts-expect-error Concept-owned Operation は分類値ではない。
const operation: TravelPlanTemporalStatus = TravelPlanStatus.Temporal.from
// @ts-expect-error 保管状態と予定期間の分類値は独立した型。
const wrongTemporalAxis: TravelPlanTemporalStatus = TravelPlanStatus.Archive.Archived
// @ts-expect-error 時間的に過去の Plan が保管済みとは限らない。
const wrongArchiveAxis: TravelPlanArchiveStatus = TravelPlanStatus.Temporal.Past

if (temporal === TravelPlanStatus.Temporal.Ongoing) {
  const narrowed: 'ongoing' = temporal
  void narrowed
}

void [archive, operation, wrongTemporalAxis, wrongArchiveAxis]
