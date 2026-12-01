import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { BudgetOverview } from './outputs/BudgetOverview'
import { TravelPlanId } from '../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import type { BudgetQuery } from './queries/BudgetQuery'
import { useBudgetQuery } from '../providers/budgetQuery'
import { BudgetOverviewFindUseCaseError } from './errors/BudgetOverviewFindUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * 予算情報の取得を表す stateless な命令的 Application Operation。Vue lifecycle を所有しない。
 */
class BudgetOverviewFindUseCase implements QueryUseCase<TravelPlanId, BudgetOverview> {

  public constructor(private readonly budgetQuery: BudgetQuery) {}

  @UseCaseErrorTranslation(BudgetOverviewFindUseCaseError.from)
  public async execute(planId: TravelPlanId): Promise<BudgetOverview> {

    TravelPlanId.parse(planId)

    return await this.budgetQuery.findOverview(planId)
  }
}

/**
 * Provider-scoped Port を取得し、呼び出しごとに UseCase を構成する。
 */
export function useBudgetOverviewFindUseCase():
    QueryUseCase<TravelPlanId, BudgetOverview> {

  return new BudgetOverviewFindUseCase(useBudgetQuery())
}
