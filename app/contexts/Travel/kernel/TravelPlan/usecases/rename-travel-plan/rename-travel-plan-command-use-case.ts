import { createTravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/travel-plan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/travel-plan-repository'
import { RenameTravelPlanCommandUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/rename-travel-plan/rename-travel-plan-command-use-case-error'

export type RenameTravelPlanInput = {
  title: string
}

export type RenameTravelPlanOutput = {
  plan: TravelPlan
}

export class RenameTravelPlanCommandUseCase {
  constructor(
    private readonly repository: TravelPlanRepository,
    private readonly planId: TravelPlanId,
  ) {}

  async execute(input: RenameTravelPlanInput): Promise<RenameTravelPlanOutput> {
    try {
      const title = createTravelPlanTitle(input.title)

      return {
        plan: await this.repository.rename(this.planId, title),
      }
    }
    catch (error) {
      throw RenameTravelPlanCommandUseCaseError.from(error)
    }
  }
}

