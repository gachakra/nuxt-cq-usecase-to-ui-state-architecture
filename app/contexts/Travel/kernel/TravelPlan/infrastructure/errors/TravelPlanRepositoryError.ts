import { ZodError } from 'zod'

import { BaseAppError } from '~/framework/error/BaseAppError'
import { Errors } from '~/support/Error/Errors'
import { Objects } from '~/support/Object/Objects'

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

/** TravelPlanRepositoryErrorCode が取り得る値。 */
export type TravelPlanRepositoryErrorCode = typeof TravelPlanRepositoryErrorCode[
  keyof typeof TravelPlanRepositoryErrorCode
]

/**
 * Infrastructure-level failure raised by a TravelPlanRepository adapter.
 *
 * HTTP and schema details are normalized here before a concrete UseCase gives
 * the failure its application-specific meaning.
 */
export class TravelPlanRepositoryError extends BaseAppError {

  public readonly code: TravelPlanRepositoryErrorCode

  protected constructor(
    code: TravelPlanRepositoryErrorCode,
    message: string,
    cause: unknown,
  ) {

    super({
      cause,
      message,
      traceId: Errors.traceId(cause),
    })
    this.code = code
  }

  /**
   * Normalizes validation and HTTP-like failures into repository categories.
   */
  public static from(error: unknown): TravelPlanRepositoryError {

    if (error instanceof TravelPlanRepositoryError) {
      return error
    }

    if (error instanceof ZodError || error instanceof RangeError) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.InvalidResponse,
        'The travel plan response did not match the transport contract.',
        error,
      )
    }

    const status = extractStatus(error)

    if (status === 404) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.NotFound,
        'The requested travel plan was not found.',
        error,
      )
    }

    if (status === 409) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.Conflict,
        'The travel plan was changed by another operation.',
        error,
      )
    }

    if (status !== undefined && status >= 500) {
      return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.Unavailable,
        'The travel plan service is unavailable.',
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

function extractStatus(error: unknown): number | undefined {

  if (!Objects.isRecord(error)) {
    return undefined
  }

  if (typeof error.statusCode === 'number') {
    return error.statusCode
  }

  return typeof error.status === 'number' ? error.status : undefined
}
