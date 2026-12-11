import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { useTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanRenameUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * TravelPlan title の validation と変更を行う framework-independent Application Operation。
 */
class TravelPlanRenameUseCase implements CommandUseCase<
    [planId: TravelPlanId, title: string],
    TravelPlan
> {

  public constructor(
      private readonly repository: TravelPlanRepository,
  ) {}

  /**
   * imperative な title change operation を実行する。
   *
   * @throws TravelPlanRenameUseCaseError input が不正、または永続化に失敗した場合。
   */
  @UseCaseErrorTranslation(TravelPlanRenameUseCaseError.from)
  public async execute(planId: TravelPlanId, title: string): Promise<TravelPlan> {
    const parsedTitle = TravelPlanTitle.parse(title)

    return await this.repository.rename(planId, parsedTitle)
  }
}

/**
 * provider-scoped Repository を取得し、stateless な TravelPlan rename operation を構成する。
 *
 * 呼び出すたびに新しい UseCase instance を返す。instance identity / lifetime は共有しない。
 */
export function useTravelPlanRenameUseCase(): CommandUseCase<
    [planId: TravelPlanId, title: string],
    TravelPlan
> {
  const repository = useTravelPlanRepository()
  return new TravelPlanRenameUseCase(repository)
}
