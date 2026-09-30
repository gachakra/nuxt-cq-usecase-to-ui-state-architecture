import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanMapper } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/mappers/TravelPlanMapper'
import type { TravelPlanHttpClient } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * HTTP-backed implementation of the TravelPlanRepository domain port.
 *
 * It owns transport mapping and repository error normalization while remaining
 * unaware of Nuxt AsyncData and Vue reactivity.
 */
export class HttpTravelPlanRepository implements TravelPlanRepository {

  public constructor(private readonly httpClient: TravelPlanHttpClient) {}

  /**
   * Retrieves and validates one TravelPlan from the HTTP API.
   */
  public async findById(id: TravelPlanId): Promise<TravelPlan> {

    try {
      const response = await this.httpClient(`/api/travel-plans/${id}`, {
        method: HttpMethod.Get,
      })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  /**
   * Renames a TravelPlan through a validated request/response boundary.
   */
  public async rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan> {

    try {
      const request = TravelPlanMapper.toRenameRequest(title)
      const response = await this.httpClient(`/api/travel-plans/${id}`, {
        body: request,
        method: HttpMethod.Patch,
      })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }
}
