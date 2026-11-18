import type { Place } from '../../domain/entities/Place'
import { PlaceId } from '../../domain/ids/PlaceId'
import type { PlaceResponse } from '../schemas/PlaceResponseSchema'

/**
 * 検証済み DTO を Place の意味へ戻す。通信値を Domain object として直接公開しない。
 */
export const PlaceMapper = {
    toDomain(response: PlaceResponse): Place {
      return {
          id:       PlaceId.parse(response.id),
          name:     response.name,
          locality: response.locality,
          regionId: response.region_id,
      }
    },
} as const
