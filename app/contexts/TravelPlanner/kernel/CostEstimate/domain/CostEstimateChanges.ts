import type { TravelPlanVisitId } from '../../TravelPlan/domain/ids/TravelPlanVisitId'
import type { Money } from '../../../shared/domain/Money'

/**
 * 許可された部分変更。省略は維持、own visitId: undefined は関連解除。
 * name / amount の undefined は解除を意味せず不正入力として拒否する。
 */
export interface CostEstimateChanges {

  readonly name?: string

  readonly amount?: Money

  readonly visitId?: TravelPlanVisitId | undefined
}
