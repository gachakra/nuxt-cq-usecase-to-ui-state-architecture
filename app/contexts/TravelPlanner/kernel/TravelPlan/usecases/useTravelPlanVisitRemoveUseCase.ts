import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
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
    [planId: TravelPlanId, visitId: TravelPlanVisit['id']],
    void
> {

  public constructor(private readonly repository: TravelPlanVisitRepository) {}

  @UseCaseErrorTranslation(TravelPlanVisitRemoveUseCaseError.from)
  public async execute(planId: TravelPlanId, visitId: TravelPlanVisit['id']): Promise<void> {
    await this.repository.remove(planId, visitId)
  }
}

/**
 * current app の Repository を使い、呼び出しごとに新しい操作を構成する。
 */
export function useTravelPlanVisitRemoveUseCase(): CommandUseCase<
    [planId: TravelPlanId, visitId: TravelPlanVisit['id']],
    void
> {
  return new TravelPlanVisitRemoveUseCase(useTravelPlanVisitRepository())
}
