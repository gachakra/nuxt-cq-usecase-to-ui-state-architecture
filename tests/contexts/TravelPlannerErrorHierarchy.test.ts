import { describe, expect, it } from 'vitest'

import { PlaceRepositoryError } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/errors/PlaceRepositoryError'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanVisitRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanVisitRepositoryError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { RepositoryError } from '~/contexts/TravelPlanner/shared/errors/RepositoryError'
import { AppError } from '~/framework/error/AppError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

describe('TravelPlanner Error の階層と Boundary', () => {
  it('TravelPlan invariant は具体的な code / 固定 message を所有し、shared category を継承する', () => {
    const error = new TravelPlanInvariantError(TravelPlanInvariantErrorCode.DuplicateVisit)
    expect(error).toBeInstanceOf(TravelPlanInvariantError)
    expect(error).toBeInstanceOf(DomainInvariantError)
    expect(error).toBeInstanceOf(AppError)
    expect(error.code).toBe(TravelPlanInvariantErrorCode.DuplicateVisit)
    expect(error.message).toBe('A place must occur only once in the current visit model.')
    expect(error).not.toHaveProperty('userMessage')
  })

  it.each([
    ['Plan', TravelPlanRepositoryError],
    ['Visit', TravelPlanVisitRepositoryError],
    ['Place', PlaceRepositoryError],
  ])('%s Repository Error は original cause / trace を失わず、Context shared の契約を満たす', (_name, ErrorType) => {
    const original = Object.assign(new Error('private transport failure'), { traceId: 'trace-repository' })
    const transport = new HttpApiError(original, 503)
    const error = ErrorType.from(transport)

    expect(error).toBeInstanceOf(ErrorType)
    expect(error).toBeInstanceOf(RepositoryError)
    expect(error).toBeInstanceOf(AppError)
    expect(error.cause).toBe(transport)
    expect(error.traceId).toBe('trace-repository')
    expect(ErrorType.from(error)).toBe(error)
  })
})
