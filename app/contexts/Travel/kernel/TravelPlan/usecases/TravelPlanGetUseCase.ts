import type { QueryUseCase } from '~/contexts/Shared/usecases/QueryUseCase'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import type { TravelPlanGetOutput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanGetOutput'
import { TravelPlanGetUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanGetUseCaseError'

/**
 * Retrieves the TravelPlan required by the current UI slice.
 *
 * This UseCase is independent from Vue and Nuxt. Repository failures are
 * converted into a concrete application error before leaving the boundary;
 * reactive execution policy is applied later by createQueryExecution.
 */
export class TravelPlanGetUseCase implements QueryUseCase<TravelPlanGetOutput> {
  public constructor(
    private readonly repository: TravelPlanRepository,
    private readonly planId: TravelPlanId,
  ) {}

  /**
   * Executes the imperative read operation.
   *
   * @throws TravelPlanGetUseCaseError when the plan cannot be retrieved.
   */
  public async execute(): Promise<TravelPlanGetOutput> {
    try {
      return {
        plan: await this.repository.findById(this.planId),
      }
    }
    catch (error) {
      throw TravelPlanGetUseCaseError.from(error)
    }
  }
}
