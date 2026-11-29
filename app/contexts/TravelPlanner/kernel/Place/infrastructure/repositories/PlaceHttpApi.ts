import { RepositoryErrorTranslation } from '~/framework/error/RepositoryErrorTranslation'
import type { Place } from '../../domain/entities/Place'
import type { PlaceRepository } from '../../domain/repositories/PlaceRepository'
import { PlaceRepositoryError } from '../errors/PlaceRepositoryError'
import { PlaceMapper } from '../mappers/PlaceMapper'
import { PlaceResponseSchema } from '../schemas/PlaceResponseSchema'
import type { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * Promise-based HTTP I/O・DTO 検証・Domain mapping を所有する場所の adapter。
 * Vue / Nuxt の取得 state はここへ持ち込まない。
 */
export class PlaceHttpApi implements PlaceRepository {

  public constructor(private readonly httpClient: HttpApiClient) {}

  @RepositoryErrorTranslation(PlaceRepositoryError.from)
  public async list(): Promise<readonly Place[]> {

    const response = await this.httpClient.request(
        '/api/places', {
          method:         HttpMethod.Get,
          responseSchema: PlaceResponseSchema.array(),
        })
    return response.map(PlaceMapper.toDomain)
  }
}
