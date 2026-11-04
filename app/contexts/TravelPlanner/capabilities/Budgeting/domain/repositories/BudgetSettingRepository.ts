import type { BudgetSetting } from '../BudgetSetting'
import type { TravelPlanId } from '../../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import type { Money } from '../../../../shared/domain/Money'

/**
 * Budgeting 固有の任意設定の保存契約。limit undefined は明示解除。
 */
export interface BudgetSettingRepository {

  find(planId: TravelPlanId): Promise<BudgetSetting>

  setLimit(planId: TravelPlanId, limit: Money | undefined): Promise<BudgetSetting>
}
