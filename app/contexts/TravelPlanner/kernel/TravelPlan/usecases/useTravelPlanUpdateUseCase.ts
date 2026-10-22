import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { useTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import type { TravelPlanUpdateInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanUpdateInput'
import { TravelPlanUpdateUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUpdateUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 旅行プランの編集可能な基本情報を保存する、stateless な Application Operation。
 * identity / status は編集しない。Transport / Vue API は concrete implementation へ持ち込まない。
 */
class TravelPlanUpdateUseCase implements CommandUseCase<
  [planId: TravelPlanId, input: TravelPlanUpdateInput],
  TravelPlan
> {

  public constructor(private readonly repository: TravelPlanRepository) {}

  /**
   * title 固有の Domain invariant を適用し、description の presence を保持して保存する。
   *
   * @throws TravelPlanUpdateUseCaseError 入力が不正、または保存に失敗した場合。
   */
  public async execute(planId: TravelPlanId, input: TravelPlanUpdateInput): Promise<TravelPlan> {
    try {
      const title = TravelPlanTitle.parse(input.title)

      return await this.repository.update(planId, {
        ...input,
        title,
      })
    }
    catch (error) {
      throw TravelPlanUpdateUseCaseError.from(error)
    }
  }
}

/**
 * 現在の provider scope の Repository で基本情報保存を構成する。
 * 呼び出しごとに UseCase を生成し、Vue DI はこの取得境界だけで使用する。
 */
export function useTravelPlanUpdateUseCase(): CommandUseCase<
  [planId: TravelPlanId, input: TravelPlanUpdateInput],
  TravelPlan
> {

  const repository = useTravelPlanRepository()
  return new TravelPlanUpdateUseCase(repository)
}
