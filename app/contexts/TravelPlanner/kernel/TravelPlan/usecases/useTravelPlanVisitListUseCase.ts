import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { TravelPlanVisit } from '../domain/TravelPlanVisit'
import type { TravelPlanId } from '../domain/ids/TravelPlanId'
import type { TravelPlanVisitRepository } from '../domain/repositories/TravelPlanVisitRepository'
import { useTravelPlanVisitRepository } from '../providers/travelPlanVisitRepository'
import { TravelPlanVisitListUseCaseError } from './errors/TravelPlanVisitListUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * 一つの Plan の訪問予定だけを取得する射影。既存の GET /visits contract を保持する。
 * 現在の Page は Plan Query の visits を表示し、この Query を並行した表示元にしない。
 * 将来この射影を使う caller が Query key / refresh を所有し、保存後は再取得する。
 */
class TravelPlanVisitListUseCase implements QueryUseCase<TravelPlanId, readonly TravelPlanVisit[]> {

  public constructor(private readonly repository: TravelPlanVisitRepository) {}

  @UseCaseErrorTranslation(TravelPlanVisitListUseCaseError.from)
  public async execute(planId: TravelPlanId): Promise<readonly TravelPlanVisit[]> {
    return await this.repository.list(planId)
  }
}

/**
 * 呼出しごとに stateless な取得操作を compose する。
 */
export function useTravelPlanVisitListUseCase(): QueryUseCase<TravelPlanId, readonly TravelPlanVisit[]> {
  return new TravelPlanVisitListUseCase(useTravelPlanVisitRepository())
}
