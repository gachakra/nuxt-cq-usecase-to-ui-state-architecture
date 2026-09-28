import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import type { TravelPlanFindQuery } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanFindQuery'
import { TravelPlanFindUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'

/**
 * Retrieves the TravelPlan required by the current UI slice.
 *
 * This UseCase is independent from Vue and Nuxt. Repository failures are
 * converted into a concrete application error before leaving the boundary;
 * reactive execution policy is applied later by createQueryExecution.
 */
export class TravelPlanFindUseCase implements QueryUseCase<TravelPlanFindQuery, TravelPlan> {

  public constructor(
    private readonly repository: TravelPlanRepository,
  ) {}

  /**
   * Executes the imperative read operation.
   *
   * @throws TravelPlanFindUseCaseError when the plan cannot be found.
   */
  public async execute(query: TravelPlanFindQuery): Promise<TravelPlan> {

    try {
      return await this.repository.findById(query.planId)
    }
    catch (error) {
      throw TravelPlanFindUseCaseError.from(error)
    }
  }
}
