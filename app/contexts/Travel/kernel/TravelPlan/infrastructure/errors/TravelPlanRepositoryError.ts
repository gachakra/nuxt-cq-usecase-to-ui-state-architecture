import { ZodError } from 'zod'

import { InvalidTravelPlanIdError } from '~/contexts/Travel/kernel/TravelPlan/domain/errors/InvalidTravelPlanIdError'
import { InvalidTravelPlanTitleError } from '~/contexts/Travel/kernel/TravelPlan/domain/errors/InvalidTravelPlanTitleError'
import { TravelPlanRepositoryErrorCode } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryErrorCode'
import { BaseAppError } from '~/framework/error/BaseAppError'
import { TraceId } from '~/support/Error/TraceId'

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
      traceId: TraceId.extract(cause),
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

    if (
      error instanceof ZodError
      || error instanceof InvalidTravelPlanIdError
      || error instanceof InvalidTravelPlanTitleError
    ) {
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

  if (!isRecord(error)) {
    return undefined
  }

  if (typeof error.statusCode === 'number') {
    return error.statusCode
  }

  return typeof error.status === 'number' ? error.status : undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
