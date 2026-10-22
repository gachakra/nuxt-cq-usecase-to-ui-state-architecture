import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * Boundary で検証済みの TravelPlan 構築値。
 * description は省略と明示的な値なしを保持したまま構築する。
 */
export interface TravelPlanNewInput {

  readonly description?: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly id: TravelPlanId

  readonly startDate: string

  readonly status: TravelPlanStatus

  readonly title: TravelPlanTitle
}
