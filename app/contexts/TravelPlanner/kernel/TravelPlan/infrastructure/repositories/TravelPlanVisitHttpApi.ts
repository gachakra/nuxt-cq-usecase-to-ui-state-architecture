import { RepositoryErrorTranslation } from '~/framework/error/RepositoryErrorTranslation'
import type { TravelPlanVisit } from '../../domain/TravelPlanVisit'
import type { TravelPlanId } from '../../domain/ids/TravelPlanId'
import type { TravelPlanVisitRepository } from '../../domain/repositories/TravelPlanVisitRepository'
import { TravelPlanVisitRepositoryError } from '../errors/TravelPlanVisitRepositoryError'
import { TravelPlanVisitMapper } from '../mappers/TravelPlanVisitMapper'
import { TravelPlanVisitAddRequestSchema } from '../schemas/TravelPlanVisitAddRequestSchema'
import { TravelPlanVisitResponseSchema } from '../schemas/TravelPlanVisitResponseSchema'
import type { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * 訪問予定の通信と mapping を所有する。Plan Content / Place の adapter を直接呼ばない。
 */
export class TravelPlanVisitHttpApi implements TravelPlanVisitRepository {

  public constructor(private readonly httpClient: HttpApiClient) {}

  @RepositoryErrorTranslation(TravelPlanVisitRepositoryError.from)
  public async list(planId: TravelPlanId): Promise<readonly TravelPlanVisit[]> {
    const response = await this.httpClient.request(this.pathFor(planId), {
      method:         HttpMethod.Get,
      responseSchema: TravelPlanVisitResponseSchema.array(),
    })
    return response.map(visit => TravelPlanVisitMapper.toDomain(planId, visit))
  }

  @RepositoryErrorTranslation(TravelPlanVisitRepositoryError.from)
  public async add(planId: TravelPlanId, placeId: TravelPlanVisit['placeId']): Promise<TravelPlanVisit> {
    const response = await this.httpClient.request(this.pathFor(planId), {
      method:         HttpMethod.Post,
      body:           { place_id: placeId },
      requestSchema:  TravelPlanVisitAddRequestSchema,
      responseSchema: TravelPlanVisitResponseSchema,
    })
    if (response.place_id !== placeId) {
      throw new RangeError('Visit response refers to a different place.')
    }
    return TravelPlanVisitMapper.toDomain(planId, response)
  }

  /**
   * 関係の削除だけを依頼する。204 は body を持たず、Domain object を生成しない。
   */
  @RepositoryErrorTranslation(TravelPlanVisitRepositoryError.from)
  public async remove(planId: TravelPlanId, visitId: TravelPlanVisit['id']): Promise<void> {
    await this.httpClient.request(`${this.pathFor(planId)}/${encodeURIComponent(visitId)}`, {
      method: HttpMethod.Delete,
    })
  }

  /**
   * HTTP path segment の encoding は adapter 内に閉じ込める。
   */
  private pathFor(planId: TravelPlanId): string {
    return `/api/travel-plans/${encodeURIComponent(planId)}/visits`
  }
}
