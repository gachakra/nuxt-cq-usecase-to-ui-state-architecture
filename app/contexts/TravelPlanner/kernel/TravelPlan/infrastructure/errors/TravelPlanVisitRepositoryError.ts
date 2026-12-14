import { RepositoryError } from '~/framework/error/RepositoryError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { TravelPlanVisitResponseMismatchError } from './TravelPlanVisitResponseMismatchError'

/**
 * Content 更新の conflict と、Visit の重複を混同しない関係専用の失敗カテゴリ。
 */
export const TravelPlanVisitRepositoryErrorCode = {
  Duplicate:       'TRAVEL_PLAN_VISIT_DUPLICATE',
  NotFound:        'TRAVEL_PLAN_VISIT_TARGET_NOT_FOUND',
  InvalidRequest:  'INVALID_TRAVEL_PLAN_VISIT_REQUEST',
  InvalidResponse: 'INVALID_TRAVEL_PLAN_VISIT_RESPONSE',
  Unavailable:     'TRAVEL_PLAN_VISIT_UNAVAILABLE',
  Unexpected:      'TRAVEL_PLAN_VISIT_REPOSITORY_UNEXPECTED',
} as const

export type TravelPlanVisitRepositoryErrorCode = typeof TravelPlanVisitRepositoryErrorCode[keyof typeof TravelPlanVisitRepositoryErrorCode]

/**
 * HTTP / Schema failure を Visit Repository の意味へ変換し、cause chain と trace を保持する。
 */
export class TravelPlanVisitRepositoryError extends RepositoryError<TravelPlanVisitRepositoryErrorCode> {

  private constructor(code: TravelPlanVisitRepositoryErrorCode, cause: unknown) {
    super(
        code,
        `Travel plan visit repository failure: ${code}`,
        cause
    )
  }

  public static from(error: unknown): TravelPlanVisitRepositoryError {
    if (error instanceof TravelPlanVisitRepositoryError) {
      return error
    }

    // 応答と要求 Place の不一致だけを既知の mapping failure として分類する。
    if (error instanceof ApiResponseMappingError) {
      const code = error.cause instanceof TravelPlanVisitResponseMismatchError
          ? TravelPlanVisitRepositoryErrorCode.InvalidResponse
          : TravelPlanVisitRepositoryErrorCode.Unexpected

      return new TravelPlanVisitRepositoryError(code, error)
    }

    let code: TravelPlanVisitRepositoryErrorCode = TravelPlanVisitRepositoryErrorCode.Unexpected
    if (error instanceof ApiResponseSchemaContractError || error instanceof RangeError) {
      code = TravelPlanVisitRepositoryErrorCode.InvalidResponse
    }
    else if (error instanceof ApiRequestSchemaContractError) {
      code = TravelPlanVisitRepositoryErrorCode.InvalidRequest
    }
    else if (error instanceof HttpApiError) {
      if (error.status === 409) {
        code = TravelPlanVisitRepositoryErrorCode.Duplicate
      }
      else if (error.status === 404) {
        code = TravelPlanVisitRepositoryErrorCode.NotFound
      }
      else if (error.status === 400 || error.status === 422) {
        code = TravelPlanVisitRepositoryErrorCode.InvalidRequest
      }
      else if (error.status !== undefined && error.status >= 500) {
        code = TravelPlanVisitRepositoryErrorCode.Unavailable
      }
    }

    return new TravelPlanVisitRepositoryError(code, error)
  }
}
