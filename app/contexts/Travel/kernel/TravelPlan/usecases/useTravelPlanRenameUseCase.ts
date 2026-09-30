import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { useTravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanRenameUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * Rename operation が受け取る対象 plan と新しい title の位置引数。
 */
export type TravelPlanRenameInputs = [planId: TravelPlanId, title: string]

/**
 * TravelPlan title の validation と変更を行う framework-independent Application Operation。
 */
class TravelPlanRenameUseCase implements CommandUseCase<TravelPlanRenameInputs, TravelPlan> {

  public constructor(
    private readonly repository: TravelPlanRepository,
  ) {}

  /**
   * imperative な title change operation を実行する。
   *
   * @throws TravelPlanRenameUseCaseError input が不正、または永続化に失敗した場合。
   */
  public async execute(planId: TravelPlanId, title: string): Promise<TravelPlan> {
    try {
      const parsedTitle = TravelPlanTitle.parse(title)

      return await this.repository.rename(planId, parsedTitle)
    }
    catch (error) {
      throw TravelPlanRenameUseCaseError.from(error)
    }
  }
}

/**
 * provider-scoped Repository を取得し、stateless な TravelPlan rename operation を構成する。
 *
 * 呼び出すたびに新しい UseCase instance を返す。instance identity / lifetime は共有しない。
 */
export function useTravelPlanRenameUseCase(): CommandUseCase<TravelPlanRenameInputs, TravelPlan> {

  const repository = useTravelPlanRepository()
  return new TravelPlanRenameUseCase(repository)
}
