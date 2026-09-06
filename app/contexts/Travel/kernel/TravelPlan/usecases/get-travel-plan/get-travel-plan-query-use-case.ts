import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/travel-plan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/travel-plan-repository'
import { GetTravelPlanQueryUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/get-travel-plan/get-travel-plan-query-use-case-error'

export type GetTravelPlanOutput = {
  plan: TravelPlan
}

export class GetTravelPlanQueryUseCase {
  constructor(
    private readonly repository: TravelPlanRepository,
    private readonly planId: TravelPlanId,
  ) {}

  async execute(): Promise<GetTravelPlanOutput> {
    try {
      return {
        plan: await this.repository.findById(this.planId),
      }
    }
    catch (error) {
      throw GetTravelPlanQueryUseCaseError.from(error)
    }
  }
}

