import { AppError } from '~/framework/error/AppError'
import { Errors } from '~/support/Error/Errors'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

/**
 * TravelPlanRepository adapter が通知する infrastructure failure category。
 */
export const TravelPlanRepositoryErrorCode = {

  Conflict: 'TRAVEL_PLAN_CONFLICT',
  InvalidResponse: 'INVALID_TRAVEL_PLAN_RESPONSE',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'TRAVEL_PLAN_REPOSITORY_UNEXPECTED',
} as const

/**
 * TravelPlanRepositoryErrorCode が取り得る値。
 */
export type TravelPlanRepositoryErrorCode = typeof TravelPlanRepositoryErrorCode[
  keyof typeof TravelPlanRepositoryErrorCode
]

/**
 * Infrastructure-level failure raised by a TravelPlanRepository adapter.
 *
 * HTTP and schema details are normalized here before a concrete UseCase gives
 * the failure its application-specific meaning.
 */
export class TravelPlanRepositoryError extends AppError {

  public readonly code: TravelPlanRepositoryErrorCode

  protected constructor(
    code: TravelPlanRepositoryErrorCode,
    message: string,
    cause: unknown,
  ) {

    super({
      cause,
      message,
      traceId: Errors.extractTraceId(cause),
    })
    this.code = code
  }

  /**
   * technical ApiError を TravelPlan Repository の意味へ変換する。
   *
   * 既に変換済みなら同じ instance を返す。その他は全て original failure を cause に
   * 保持し、HttpApiError の status と schema violation の方向を区別する。
   */
  public static from(error: unknown): TravelPlanRepositoryError {

    if (error instanceof TravelPlanRepositoryError) {
      return error
    }

    if (error instanceof ApiResponseSchemaContractError || error instanceof RangeError) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.InvalidResponse,
        'The travel plan response did not match the transport contract.',
        error,
      )
    }

    if (error instanceof HttpApiError && error.status === HttpStatus.NotFound) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.NotFound,
        'The requested travel plan was not found.',
        error,
      )
    }

    if (error instanceof HttpApiError && error.status === HttpStatus.Conflict) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.Conflict,
        'The travel plan was changed by another operation.',
        error,
      )
    }

    if (error instanceof HttpApiError && error.status !== undefined && error.status >= 500) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.Unavailable,
        'The travel plan service is unavailable.',
        error,
      )
    }

    if (error instanceof ApiRequestSchemaContractError) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.Unexpected,
        'The travel plan request did not match the transport contract.',
        error,
      )
    }

    return new TravelPlanRepositoryError(
      TravelPlanRepositoryErrorCode.Unexpected,
      'Unexpected failure in the travel plan repository.',
      error,
    )
  }
}
