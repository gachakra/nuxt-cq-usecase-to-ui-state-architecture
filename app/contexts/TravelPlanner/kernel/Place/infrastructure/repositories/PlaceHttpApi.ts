import { RepositoryErrorTranslation } from '~/framework/error/RepositoryErrorTranslation'
import type { Place } from '../../domain/entities/Place'
import type { PlaceRepository } from '../../domain/repositories/PlaceRepository'
import { PlaceRepositoryError } from '../errors/PlaceRepositoryError'
import { PlaceMapper } from '../mappers/PlaceMapper'
import { PlaceResponseSchema } from '../schemas/PlaceResponseSchema'
import type { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { HttpResponseMapping } from '~/support/Http/HttpResponseMapping'

/**
 * Promise-based HTTP I/O・DTO 検証・Domain mapping を所有する場所の adapter。
 * Vue / Nuxt の取得 state はここへ持ち込まない。
 */
export class PlaceHttpApi implements PlaceRepository {

  public constructor(private readonly apiClient: HttpApiClient) {}

  @RepositoryErrorTranslation(PlaceRepositoryError.from)
  public async list(): Promise<readonly Place[]> {

    const response = await this.apiClient.request(
        '/api/places', {
          method:         HttpMethod.Get,
          responseSchema: PlaceResponseSchema.array(),
        })

    return HttpResponseMapping.apply(response, (data: typeof response.data) => data.map(PlaceMapper.toDomain))
  }
}
