import type { GetTravelPlanOutput } from '~/contexts/Travel/kernel/TravelPlan/usecases/get-travel-plan/get-travel-plan-query-use-case'
import type { RenameTravelPlanOutput } from '~/contexts/Travel/kernel/TravelPlan/usecases/rename-travel-plan/rename-travel-plan-command-use-case'
import type { TravelPlanOverview } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/travel-plan-overview'

type TravelPlanOutput = GetTravelPlanOutput | RenameTravelPlanOutput

const dateFormatter = new Intl.DateTimeFormat('ja-JP', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export const TravelPlanPresenter = {
  toOverview(output: TravelPlanOutput): TravelPlanOverview {
    const { plan } = output
    const start = new Date(`${plan.startDate}T00:00:00Z`)
    const end = new Date(`${plan.endDate}T00:00:00Z`)
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1

    return {
      dateRange: `${dateFormatter.format(start)} — ${dateFormatter.format(end)}`,
      destination: plan.destination,
      durationLabel: `${days}日間`,
      highlights: plan.highlights,
      id: plan.id,
      statusLabel: plan.status === 'ready' ? '準備完了' : '下書き',
      title: plan.title,
    }
  },
}

