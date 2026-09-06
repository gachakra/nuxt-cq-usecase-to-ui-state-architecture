import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/travel-plan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/travel-plan-repository'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/travel-plan-repository-error'
import { TravelPlanMapper } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/mappers/travel-plan-mapper'

export type TravelPlanHttpClient = (
  request: string,
  options?: {
    body?: Record<string, unknown>
    method?: 'GET' | 'PATCH'
  },
) => Promise<unknown>

export class HttpTravelPlanRepository implements TravelPlanRepository {
  constructor(private readonly httpClient: TravelPlanHttpClient) {}

  async findById(id: TravelPlanId): Promise<TravelPlan> {
    try {
      const response = await this.httpClient(`/api/travel-plans/${id}`, {
        method: 'GET',
      })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  async rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan> {
    try {
      const request = TravelPlanMapper.toRenameRequest(title)
      const response = await this.httpClient(`/api/travel-plans/${id}`, {
        body: request,
        method: 'PATCH',
      })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }
}
