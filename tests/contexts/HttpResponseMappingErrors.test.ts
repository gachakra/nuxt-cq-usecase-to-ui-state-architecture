import { describe, expect, it } from 'vitest'

import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanRepositoryError, TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanVisitRepositoryError, TravelPlanVisitRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanVisitRepositoryError'
import { PlaceRepositoryError, PlaceRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/errors/PlaceRepositoryError'
import { CostEstimateRepositoryError, CostEstimateRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/CostEstimate/infrastructure/errors/CostEstimateRepositoryError'
import { BudgetSettingRepositoryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetSettingRepositoryError'
import { BudgetQueryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetQueryError'
import { BudgetPortErrorCode } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetPortErrorCode'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { TraceId } from '~/support/Tracing/TraceId'

describe.each([
  { port: 'TravelPlan', convert: TravelPlanRepositoryError.from, unexpected: TravelPlanRepositoryErrorCode.Unexpected },
  { port: 'Visit', convert: TravelPlanVisitRepositoryError.from, unexpected: TravelPlanVisitRepositoryErrorCode.Unexpected },
  { port: 'Place', convert: PlaceRepositoryError.from, unexpected: PlaceRepositoryErrorCode.Unexpected },
  { port: 'CostEstimate', convert: CostEstimateRepositoryError.from, unexpected: CostEstimateRepositoryErrorCode.Unexpected },
  { port: 'BudgetSetting', convert: BudgetSettingRepositoryError.from, unexpected: BudgetPortErrorCode.Unexpected },
  { port: 'BudgetQuery', convert: BudgetQueryError.from, unexpected: BudgetPortErrorCode.Unexpected },
])('$port response mapping の意味分類', ({ convert, unexpected }) => {
  it.each([
    new RangeError('private programming failure'),
    new TypeError('private programming failure'),
    new DomainInvariantError('unrelated-invariant', 'private invariant'),
    new Error('nested failure', { cause: new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidTitleLength) }),
    { detail: 'not an Error' },
  ])('未知の direct cause を入力・応答の不備と推定しない', original => {
    const traceId = TraceId.parse('mapping-failure-trace')
    const mapping = new ApiResponseMappingError(original, traceId)
    const converted = convert(mapping)

    expect(converted).toMatchObject({ code: unexpected, traceId })
    expect(converted.cause).toBe(mapping)
    expect(mapping.cause).toBe(original)
    expect(convert(converted)).toBe(converted)
  })
})

it('複合 Budget ReadPort は構成 Kernel の既知の invariant を InvalidResponse として保持する', () => {
  const original = new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidTitleLength)
  const traceId = TraceId.parse('budget-title-invariant')
  const mapping = new ApiResponseMappingError(original, traceId)
  const failure = BudgetQueryError.from(mapping)

  expect(failure).toMatchObject({ code: BudgetPortErrorCode.InvalidResponse, traceId })
  expect(failure.cause).toBe(mapping)
  expect(mapping.cause).toBe(original)
})
