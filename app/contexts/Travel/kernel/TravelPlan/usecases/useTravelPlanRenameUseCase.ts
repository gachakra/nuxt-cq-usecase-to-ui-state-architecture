import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { useTravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/providers/travelPlanRepository'
import type { TravelPlanRenameInput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanRenameInput'
import { TravelPlanRenameUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * TravelPlan title の validation と変更を行う framework-independent Application Operation。
 */
class TravelPlanRenameUseCase implements CommandUseCase<TravelPlanRenameInput, TravelPlan> {

  public constructor(
    private readonly repository: TravelPlanRepository,
  ) {}

  /**
   * imperative な title change operation を実行する。
   *
   * @throws TravelPlanRenameUseCaseError input が不正、または永続化に失敗した場合。
   */
  public async execute(input: TravelPlanRenameInput): Promise<TravelPlan> {
    try {
      const title = TravelPlanTitle.parse(input.title)

      return await this.repository.rename(input.planId, title)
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
export function useTravelPlanRenameUseCase(): CommandUseCase<TravelPlanRenameInput, TravelPlan> {

  const repository = useTravelPlanRepository()
  return new TravelPlanRenameUseCase(repository)
}
