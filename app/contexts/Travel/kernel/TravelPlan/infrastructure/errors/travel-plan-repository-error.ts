import { z } from 'zod'
import { InvalidTravelPlanIdError } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import { InvalidTravelPlanTitleError } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import { BaseAppError } from '~/support/Error/app-error'

type RepositoryErrorCode =
  | 'TRAVEL_PLAN_NOT_FOUND'
  | 'TRAVEL_PLAN_CONFLICT'
  | 'TRAVEL_PLAN_UNAVAILABLE'
  | 'INVALID_TRAVEL_PLAN_RESPONSE'
  | 'TRAVEL_PLAN_REPOSITORY_UNEXPECTED'

export class TravelPlanRepositoryError extends BaseAppError {
  readonly code: RepositoryErrorCode

  protected constructor(
    code: RepositoryErrorCode,
    message: string,
    cause: unknown,
  ) {
    super({
      cause,
      message,
      traceId: extractTraceId(cause),
    })
    this.code = code
  }

  static from(error: unknown): TravelPlanRepositoryError {
    if (error instanceof TravelPlanRepositoryError) {
      return error
    }

    if (
      error instanceof z.ZodError
      || error instanceof InvalidTravelPlanIdError
      || error instanceof InvalidTravelPlanTitleError
    ) {
      return new TravelPlanRepositoryError(
        'INVALID_TRAVEL_PLAN_RESPONSE',
        'The travel plan response did not match the transport contract.',
        error,
      )
    }

    const status = extractStatus(error)

    if (status === 404) {
      return new TravelPlanRepositoryError(
        'TRAVEL_PLAN_NOT_FOUND',
        'The requested travel plan was not found.',
        error,
      )
    }

    if (status === 409) {
      return new TravelPlanRepositoryError(
        'TRAVEL_PLAN_CONFLICT',
        'The travel plan was changed by another operation.',
        error,
      )
    }

    if (status !== undefined && status >= 500) {
      return new TravelPlanRepositoryError(
        'TRAVEL_PLAN_UNAVAILABLE',
        'The travel plan service is unavailable.',
        error,
      )
    }

    return new TravelPlanRepositoryError(
      'TRAVEL_PLAN_REPOSITORY_UNEXPECTED',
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

export function extractTraceId(error: unknown): string | undefined {
  if (!isRecord(error)) {
    return undefined
  }

  if (typeof error.traceId === 'string') {
    return error.traceId
  }

  if (isRecord(error.data) && typeof error.data.traceId === 'string') {
    return error.data.traceId
  }

  if (isRecord(error.cause)) {
    return extractTraceId(error.cause)
  }

  return undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

