import { createTravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import { HttpTravelPlanRepository, type TravelPlanHttpClient } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/repositories/http-travel-plan-repository'
import { GetTravelPlanQueryUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/get-travel-plan/get-travel-plan-query-use-case'
import { RenameTravelPlanCommandUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/rename-travel-plan/rename-travel-plan-command-use-case'

export function createTravelPlanProvider(
  httpClient: TravelPlanHttpClient,
  rawPlanId: string,
) {
  const repository = new HttpTravelPlanRepository(httpClient)
  const planId = createTravelPlanId(rawPlanId)

  return {
    getTravelPlanQueryUseCase: new GetTravelPlanQueryUseCase(repository, planId),
    renameTravelPlanCommandUseCase: new RenameTravelPlanCommandUseCase(repository, planId),
  }
}

