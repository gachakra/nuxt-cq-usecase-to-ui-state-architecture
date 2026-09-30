import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { useTravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/providers/travelPlanRepository'
import type { TravelPlanFindQuery } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanFindQuery'
import { TravelPlanFindUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * TravelPlan の取得を実行する framework-independent Application Operation。
 */
class TravelPlanFindUseCase implements QueryUseCase<TravelPlanFindQuery, TravelPlan> {

  public constructor(
    private readonly repository: TravelPlanRepository,
  ) {}

  /**
   * imperative な read operation を実行する。
   *
   * @throws TravelPlanFindUseCaseError TravelPlan を取得できない場合。
   */
  public async execute(query: TravelPlanFindQuery): Promise<TravelPlan> {
    try {
      return await this.repository.findById(query.planId)
    }
    catch (error) {
      throw TravelPlanFindUseCaseError.from(error)
    }
  }
}

/**
 * provider-scoped Repository を取得し、stateless な TravelPlan find operation を構成する。
 *
 * 呼び出すたびに新しい UseCase instance を返す。instance identity / lifetime は共有しない。
 */
export function useTravelPlanFindUseCase(): QueryUseCase<TravelPlanFindQuery, TravelPlan> {

  const repository = useTravelPlanRepository()
  return new TravelPlanFindUseCase(repository)
}
