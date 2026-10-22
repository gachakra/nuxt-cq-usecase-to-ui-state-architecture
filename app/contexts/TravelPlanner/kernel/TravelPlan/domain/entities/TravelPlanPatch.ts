import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'

/**
 * immutable な Domain copy に適用する値。Application の更新 Input / HTTP DTO とは別契約。
 * description の省略は維持、present + undefined は値なしを適用する。
 */
export interface TravelPlanPatch {

  readonly description?: string | undefined

  readonly destination?: string

  readonly endDate?: string

  readonly highlights?: readonly string[]

  readonly startDate?: string

  readonly status?: TravelPlanStatus

  readonly title?: TravelPlanTitle
}
