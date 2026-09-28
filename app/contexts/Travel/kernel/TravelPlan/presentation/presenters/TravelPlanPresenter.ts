import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanOverview } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanOverview'

const millisecondsPerDay = 86_400_000
const dateFormatter = new Intl.DateTimeFormat('ja-JP', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/**
 * Projects application output into display-ready TravelPlan UI state.
 */
export const TravelPlanPresenter = {

  /** TravelPlan を shared card model へ変換する。 */
  toOverview(plan: TravelPlan): TravelPlanOverview {

    const start = new Date(`${plan.startDate}T00:00:00Z`)
    const end = new Date(`${plan.endDate}T00:00:00Z`)
    const days = Math.round((end.getTime() - start.getTime()) / millisecondsPerDay) + 1

    return {
      dateRange: `${dateFormatter.format(start)} — ${dateFormatter.format(end)}`,
      destination: plan.destination,
      durationLabel: `${days}日間`,
      highlights: plan.highlights,
      id: plan.id,
      statusLabel: plan.status === TravelPlanStatus.Ready ? '準備完了' : '下書き',
      title: plan.title,
    }
  },
} as const
