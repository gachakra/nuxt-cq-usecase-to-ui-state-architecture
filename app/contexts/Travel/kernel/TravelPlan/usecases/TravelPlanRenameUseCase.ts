import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import type { TravelPlanRenameInput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanRenameInput'
import type { TravelPlanRenameOutput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanRenameOutput'
import { TravelPlanRenameUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'

/**
 * Validates and changes the title of a TravelPlan.
 *
 * The UseCase owns application orchestration and error meaning. It does not
 * expose Vue state, transport DTOs, or Nuxt execution policy.
 */
export class TravelPlanRenameUseCase implements CommandUseCase<TravelPlanRenameInput, TravelPlanRenameOutput> {

  public constructor(
    private readonly repository: TravelPlanRepository,
    private readonly planId: TravelPlanId,
  ) {}

  /**
   * Executes the imperative title change.
   *
   * @throws TravelPlanRenameUseCaseError for invalid input or persistence
   * failures translated into application meaning.
   */
  public async execute(input: TravelPlanRenameInput): Promise<TravelPlanRenameOutput> {
    try {
      const title = TravelPlanTitle.parse(input.title)

      return {
        plan: await this.repository.rename(this.planId, title),
      }
    }
    catch (error) {
      throw TravelPlanRenameUseCaseError.from(error)
    }
  }
}
