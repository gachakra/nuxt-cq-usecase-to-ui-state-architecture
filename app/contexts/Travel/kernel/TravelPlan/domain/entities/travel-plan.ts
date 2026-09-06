import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'

export type TravelPlan = {
  destination: string
  endDate: string
  highlights: readonly string[]
  id: TravelPlanId
  startDate: string
  status: 'draft' | 'ready'
  title: TravelPlanTitle
}

