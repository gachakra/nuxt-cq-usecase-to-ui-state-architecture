import type { TravelPlanVisit } from '../domain/TravelPlanVisit'
import type { TravelPlanId } from '../domain/ids/TravelPlanId'
import type { TravelPlanVisitRepository } from '../domain/repositories/TravelPlanVisitRepository'
import { useTravelPlanVisitRepository } from '../providers/travelPlanVisitRepository'
import { TravelPlanVisitListUseCaseError } from './errors/TravelPlanVisitListUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * 一つの Plan の訪問予定を取得する。Query cache / reactive state は Execution が所有する。
 */
class TravelPlanVisitListUseCase implements QueryUseCase<TravelPlanId, readonly TravelPlanVisit[]> {

  public constructor(private readonly repository: TravelPlanVisitRepository) {}

  public async execute(planId: TravelPlanId): Promise<readonly TravelPlanVisit[]> {
    try {
      return await this.repository.list(planId)
    }
    catch (error) {
      throw TravelPlanVisitListUseCaseError.from(error)
    }
  }
}

/**
 * 呼出しごとに stateless な取得操作を compose する。
 */
export function useTravelPlanVisitListUseCase(): QueryUseCase<TravelPlanId, readonly TravelPlanVisit[]> {
  return new TravelPlanVisitListUseCase(useTravelPlanVisitRepository())
}
