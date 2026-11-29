import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { useTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import type { TravelPlanUpdateInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanUpdateInput'
import { TravelPlanUpdateUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUpdateUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 旅行プランの基本情報と全訪問予定を一括保存する、stateless な Application Operation。
 * プランの identity は保持する。Transport / Vue API は concrete implementation へ持ち込まない。
 */
class TravelPlanUpdateUseCase implements CommandUseCase<
    [planId: TravelPlanId, input: TravelPlanUpdateInput],
    TravelPlan
> {

  public constructor(private readonly repository: TravelPlanRepository) {}

  /**
   * title / 行き先 Region / Spot を検証して全 Content と Visit を置換する。description の省略 / undefined は既存の説明を消去し、endDate の undefined は帰着日を消去する。
   * その他の field / 日付順序は Repository の送信前 Schema と Server ingress が検証する。Create と型が同じでも
   * Application の runtime validation policy を共通化したことにはしない。
   *
   * @throws TravelPlanUpdateUseCaseError 入力が不正、または保存に失敗した場合。
   */
  @UseCaseErrorTranslation(TravelPlanUpdateUseCaseError.from)
  public async execute(planId: TravelPlanId, input: TravelPlanUpdateInput): Promise<TravelPlan> {
    const { visits, ...content } = input
    const title = TravelPlanTitle.parse(input.title)
    TravelPlan.assertValidDestinationRegions(content.destinationRegionIds)
    TravelPlan.assertValidVisitPlaces(visits.map(visit => visit.placeId))

    return await this.repository.update(
        planId,
        { ...content, title },
        visits,
    )
  }
}

/**
 * 現在の provider scope の Repository で Plan の一括保存を構成する。
 * 呼び出しごとに UseCase を生成し、Vue DI はこの取得境界だけで使用する。
 */
export function useTravelPlanUpdateUseCase(): CommandUseCase<
    [planId: TravelPlanId, input: TravelPlanUpdateInput],
    TravelPlan
> {
  const repository = useTravelPlanRepository()
  return new TravelPlanUpdateUseCase(repository)
}
