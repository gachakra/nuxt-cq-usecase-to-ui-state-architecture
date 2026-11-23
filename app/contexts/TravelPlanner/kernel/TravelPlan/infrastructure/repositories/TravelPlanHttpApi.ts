import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import { TravelPlanFindResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanFindResponseSchema'
import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanMapper } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/mappers/TravelPlanMapper'
import { TravelPlanRenameRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import { TravelPlanResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { TravelPlanUpdateRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanUpdateRequestSchema'
import { MapRepositoryError } from '~/framework/error/MapRepositoryError'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { TravelPlanCreateRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanCreateRequestSchema'
import { TravelPlanListResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanListResponseSchema'
import type { TravelPlanVisitInput } from '../../domain/TravelPlanVisitInput'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

/**
 * TravelPlanRepository port を HTTP API で直接実現する Context Infrastructure adapter。
 *
 * Domain value と transport DTO の mapping、endpoint / method / schema の選択、
 * technical ApiError から Repository Error への意味変換を所有する。HTTP 実行と
 * validation timing は HttpApiClient に任せ、Vue / Nuxt Execution には依存しない。
 * ID は URL の1 segment として encode し、予約文字を query / fragment として解釈させない。
 */
export class TravelPlanHttpApi implements TravelPlanRepository {

  public constructor(private readonly httpClient: HttpApiClient) {}

  /**
   * 一覧を transport boundary で全要素検証し、Domain の複数値へ変換する。
   */
  public async list(): Promise<readonly TravelPlan[]> {
    try {
      const response = await this.httpClient.request('/api/travel-plans', {
        method:         HttpMethod.Get,
        responseSchema: TravelPlanListResponseSchema,
      })
      return response.map(TravelPlanMapper.toDomain)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  /**
   * ID を指定せず作成する。Server が発行した ID を含む response を Domain として返す。
   */
  public async create(content: TravelPlanContent, placeIdsToVisit: readonly PlaceId[]): Promise<TravelPlan> {
    try {
      const response = await this.httpClient.request('/api/travel-plans', {
        body:           TravelPlanMapper.toCreateRequest(content, placeIdsToVisit),
        method:         HttpMethod.Post,
        requestSchema:  TravelPlanCreateRequestSchema,
        responseSchema: TravelPlanResponseSchema,
      })
      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  /**
   * 検証済み response を Domain value に復元する。
   */
  public find(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
    return MapRepositoryError.run(TravelPlanRepositoryError.from, async () => {
      const response = await this.httpClient.request(
          this.pathFor(id), {
            method:         HttpMethod.Get,
            responseSchema: TravelPlanFindResponseSchema,
          })

      return TravelPlanMapper.toWithPlaces(response)
    })
  }

  /**
   * Domain title を request DTO 候補に写し、通信直前の schema parse を Client に委ねる。
   */
  public async rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan> {
    try {
      const request = TravelPlanMapper.toRenameRequest(title)

      const response = await this.httpClient.request(
          this.pathFor(id), {
            body:           request,
            method:         HttpMethod.Patch,
            requestSchema:  TravelPlanRenameRequestSchema,
            responseSchema: TravelPlanResponseSchema,
          })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  /**
   * 既存 Plan の全 Content / 訪問予定を一回の PUT で置換する。Rename の PATCH とは区別する。
   * description の省略 / undefined も Mapper が明示 null にし、既存の説明を消去する。
   * parse timing は HttpApiClient が所有する。
   */
  public async update(
      id: TravelPlanId,
      content: TravelPlanContent,
      visits: readonly TravelPlanVisitInput[],
  ): Promise<TravelPlan> {
    try {
      const request = TravelPlanMapper.toUpdateRequest(content, visits)

      const response = await this.httpClient.request(
          this.pathFor(id), {
            body:           request,
            method:         HttpMethod.Put,
            requestSchema:  TravelPlanUpdateRequestSchema,
            responseSchema: TravelPlanResponseSchema,
          })

      return TravelPlanMapper.toDomain(response)
    }
    catch (error) {
      throw TravelPlanRepositoryError.from(error)
    }
  }

  /**
   * ID の URL 表現は HTTP boundary が所有し、各 operation に encoding を散在させない。
   */
  private pathFor(id: TravelPlanId): string {
    return `/api/travel-plans/${encodeURIComponent(id)}`
  }
}
