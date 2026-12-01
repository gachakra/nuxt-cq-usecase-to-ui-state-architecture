import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import { TravelPlan } from '../domain/entities/TravelPlan'
import type { TravelPlanVisit } from '../domain/TravelPlanVisit'
import type { TravelPlanId } from '../domain/ids/TravelPlanId'
import type { TravelPlanVisitRepository } from '../domain/repositories/TravelPlanVisitRepository'
import { useTravelPlanVisitRepository } from '../providers/travelPlanVisitRepository'
import { TravelPlanVisitAddUseCaseError } from './errors/TravelPlanVisitAddUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 場所を Plan の訪問予定へ追加する stateless Command。存在・重複・保存整合性は Server 所有。
 */
class TravelPlanVisitAddUseCase implements CommandUseCase<
    [planId: TravelPlanId, placeId: TravelPlanVisit['placeId']],
    TravelPlanVisit
> {

  public constructor(private readonly repository: TravelPlanVisitRepository) {}

  @UseCaseErrorTranslation(TravelPlanVisitAddUseCaseError.from)
  public async execute(planId: TravelPlanId, placeId: TravelPlanVisit['placeId']): Promise<TravelPlanVisit> {
    TravelPlan.assertValidVisitPlaces([placeId])
    return await this.repository.add(planId, placeId)
  }
}

/**
 * 現在の Repository を取得して新しい操作を構成する。execute は Vue API を使用しない。
 */
export function useTravelPlanVisitAddUseCase(): CommandUseCase<
    [planId: TravelPlanId, placeId: TravelPlanVisit['placeId']],
    TravelPlanVisit
> {
  return new TravelPlanVisitAddUseCase(useTravelPlanVisitRepository())
}
