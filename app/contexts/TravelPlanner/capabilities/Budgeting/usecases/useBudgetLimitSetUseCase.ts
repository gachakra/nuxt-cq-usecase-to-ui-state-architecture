import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { BudgetSetting } from '../domain/BudgetSetting'
import { TravelPlanId } from '../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import { Money } from '../../../shared/domain/Money'
import type { BudgetSettingRepository } from '../domain/repositories/BudgetSettingRepository'
import { useBudgetSettingRepository } from '../providers/budgetSettingRepository'
import { BudgetLimitSetUseCaseError } from './errors/BudgetLimitSetUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 予算上限の設定を表す stateless な命令的 Application Operation。Vue lifecycle を所有しない。
 */
class BudgetLimitSetUseCase implements CommandUseCase<[planId: TravelPlanId, limit: Money | undefined], BudgetSetting> {

  public constructor(private readonly repository: BudgetSettingRepository) {}

  @UseCaseErrorTranslation(BudgetLimitSetUseCaseError.from)
  public async execute(planId: TravelPlanId, limit: Money | undefined): Promise<BudgetSetting> {

    TravelPlanId.parse(planId)

    const validated = limit === undefined
        ? undefined
        : Money.create(limit.amount, limit.currency)

    return await this.repository.setLimit(planId, validated)
  }
}

/**
 * Provider-scoped Port を取得し、呼び出しごとに UseCase を構成する。
 */
export function useBudgetLimitSetUseCase():
    CommandUseCase<[planId: TravelPlanId, limit: Money | undefined], BudgetSetting> {

  return new BudgetLimitSetUseCase(useBudgetSettingRepository())
}
