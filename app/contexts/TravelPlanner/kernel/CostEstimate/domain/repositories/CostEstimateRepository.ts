import type { CostEstimate } from '../entities/CostEstimate'
import type { CostEstimateId } from '../ids/CostEstimateId'
import type { CostEstimateInput } from '../CostEstimateInput'
import type { CostEstimateChanges } from '../CostEstimateChanges'
import type { TravelPlanId } from '../../../TravelPlan/domain/ids/TravelPlanId'

/**
 * 見積の Domain persistence port。BudgetOverview の複合取得は所有しない。
 * 部分変更は現在値へ適用してから Server で検証・一単位で確定する。
 */
export interface CostEstimateRepository {

  list(planId: TravelPlanId): Promise<readonly CostEstimate[]>

  create(input: CostEstimateInput): Promise<CostEstimate>

  update(id: CostEstimateId, changes: CostEstimateChanges): Promise<CostEstimate>

  remove(id: CostEstimateId): Promise<void>
}
