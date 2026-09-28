import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import { HttpTravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/repositories/HttpTravelPlanRepository'
import type { TravelPlanHttpClient } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpClient'
import { TravelPlanFindUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/TravelPlanFindUseCase'
import { TravelPlanRenameUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/TravelPlanRenameUseCase'
import type { TravelPlanFindQuery } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanFindQuery'

/**
 * Composes the concrete repository and TravelPlan UseCases for one plan.
 *
 * Framework-specific HTTP behavior is injected by the UI composition root;
 * neither the repository nor the UseCases import Nuxt APIs.
 */
export function createTravelPlanProvider(
  httpClient: TravelPlanHttpClient,
  rawPlanId: string,
) {

  const repository = new HttpTravelPlanRepository(httpClient)
  const planId = TravelPlanId.parse(rawPlanId)

  const buildTravelPlanFindQuery = (): TravelPlanFindQuery => ({
    planId,
  })

  return {
    buildTravelPlanFindQuery,
    travelPlanFindUseCase: new TravelPlanFindUseCase(repository),
    travelPlanRenameUseCase: new TravelPlanRenameUseCase(repository, planId),
  }
}
