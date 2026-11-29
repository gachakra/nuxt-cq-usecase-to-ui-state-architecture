import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { useTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanListUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanListUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * 日程順の全プランを取得する stateless な Query。Transport / Vue state を所有しない。
 */
class TravelPlanListUseCase implements QueryUseCase<void, readonly TravelPlan[]> {

  public constructor(private readonly repository: TravelPlanRepository) {}

  /**
   * Repository の順序を保持して取得し、一覧の Application failure へ意味を変換する。
   */
  @UseCaseErrorTranslation(TravelPlanListUseCaseError.from)
  public async execute(): Promise<readonly TravelPlan[]> {
    return await this.repository.list()
  }
}

/**
 * Vue DI はこの取得境界だけで使い、呼出しごとに一覧操作を compose する。
 */
export function useTravelPlanListUseCase(): QueryUseCase<void, readonly TravelPlan[]> {
  return new TravelPlanListUseCase(useTravelPlanRepository())
}
