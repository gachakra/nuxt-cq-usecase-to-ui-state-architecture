import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { useTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'
import { MapUseCaseError } from '~/framework/error/MapUseCaseError'

/**
 * TravelPlan の取得を実行するVue/Nuxt Reactive API非依存のApplication Operation。
 * 検索対象は単一の ID だけなので、入力を包む Query DTO は設けず直接受け取る。
 */
class TravelPlanFindUseCase implements QueryUseCase<TravelPlanId, TravelPlanWithPlaces> {

  public constructor(
      private readonly repository: TravelPlanRepository,
  ) {}

  /**
   * imperative な read operation を実行する。
   *
   * @throws TravelPlanFindUseCaseError TravelPlan を取得できない場合。
   */
  public execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
    return MapUseCaseError.run(
        TravelPlanFindUseCaseError.from,
        () => this.repository.find(id),
    )
  }
}

/**
 * provider-scoped Repository を取得し、stateless な TravelPlan find operation を構成する。
 *
 * 呼び出すたびに新しい UseCase instance を返す。instance identity / lifetime は共有しない。
 */
export function useTravelPlanFindUseCase(): QueryUseCase<TravelPlanId, TravelPlanWithPlaces> {
  const repository = useTravelPlanRepository()
  return new TravelPlanFindUseCase(repository)
}
