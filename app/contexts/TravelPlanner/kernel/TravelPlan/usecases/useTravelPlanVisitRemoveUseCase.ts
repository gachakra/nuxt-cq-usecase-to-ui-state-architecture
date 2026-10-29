import type { TravelPlanVisit } from '../domain/TravelPlanVisit'
import type { TravelPlanId } from '../domain/ids/TravelPlanId'
import type { TravelPlanVisitRepository } from '../domain/repositories/TravelPlanVisitRepository'
import { useTravelPlanVisitRepository } from '../providers/travelPlanVisitRepository'
import { TravelPlanVisitRemoveUseCaseError } from './errors/TravelPlanVisitRemoveUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * Plan の訪問予定から場所との関係だけを削除する stateless Command。
 * 存在確認と削除の整合性は Server が所有し、Plan Content や Place 本体は変更しない。
 */
class TravelPlanVisitRemoveUseCase implements CommandUseCase<
    [planId: TravelPlanId, placeId: TravelPlanVisit['placeId']],
    void
> {

  public constructor(private readonly repository: TravelPlanVisitRepository) {}

  public async execute(planId: TravelPlanId, placeId: TravelPlanVisit['placeId']): Promise<void> {
    try {
      await this.repository.remove(planId, placeId)
    }
    catch (error) {
      throw TravelPlanVisitRemoveUseCaseError.from(error)
    }
  }
}

/**
 * current app の Repository を使い、呼び出しごとに新しい操作を構成する。
 */
export function useTravelPlanVisitRemoveUseCase(): CommandUseCase<
    [planId: TravelPlanId, placeId: TravelPlanVisit['placeId']],
    void
> {
  return new TravelPlanVisitRemoveUseCase(useTravelPlanVisitRepository())
}
