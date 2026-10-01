import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanMapper } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/mappers/TravelPlanMapper'
import { TravelPlanRenameRequestSchema } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import { TravelPlanResponseSchema } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * TravelPlanRepository port を HTTP API で直接実現する Context Infrastructure adapter。
 *
 * Domain value と transport DTO の mapping、endpoint / method / schema の選択、
 * technical ApiError から Repository Error への意味変換を所有する。HTTP 実行と
 * validation timing は HttpApiClient に任せ、Vue / Nuxt Execution には依存しない。
 */
export class TravelPlanHttpApi implements TravelPlanRepository {

  public constructor(private readonly httpApiClient: HttpApiClient) {}

  /**
   * 検証済み response を Domain value に復元する。
   */
  public async findById(id: TravelPlanId): Promise<TravelPlan> {

    try {
      const response = await this.httpApiClient.request(`/api/travel-plans/${id}`, {
        method: HttpMethod.Get,
        responseSchema: TravelPlanResponseSchema,
      })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  /**
   * Domain title を request DTO 候補に写し、通信直前の schema parse を Client に委ねる。
   */
  public async rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan> {

    try {
      const request = TravelPlanMapper.toRenameRequest(title)
      const response = await this.httpApiClient.request(`/api/travel-plans/${id}`, {
        body: request,
        method: HttpMethod.Patch,
        requestSchema: TravelPlanRenameRequestSchema,
        responseSchema: TravelPlanResponseSchema,
      })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }
}
