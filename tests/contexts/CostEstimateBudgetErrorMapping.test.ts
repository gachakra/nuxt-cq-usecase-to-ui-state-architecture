import { describe, expect, it } from 'vitest'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { HttpRequestFailureStatus } from '~/contexts/TravelPlanner/shared/infrastructure/HttpRequestFailureStatus'
import { CostEstimateRepositoryError, CostEstimateRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/CostEstimate/infrastructure/errors/CostEstimateRepositoryError'
import { BudgetQueryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetQueryError'
import { BudgetSettingRepositoryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetSettingRepositoryError'
import { BudgetPortErrorCode } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetPortErrorCode'
import { CostEstimateCreateUseCaseError } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/errors/CostEstimateCreateUseCaseError'
import { CostEstimateUpdateUseCaseError } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/errors/CostEstimateUpdateUseCaseError'
import { CostEstimateRemoveUseCaseError } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/errors/CostEstimateRemoveUseCaseError'
import { CostEstimateUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/errors/CostEstimateUseCaseErrorCode'
import { BudgetLimitSetUseCaseError } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/errors/BudgetLimitSetUseCaseError'
import { BudgetOverviewFindUseCaseError } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/errors/BudgetOverviewFindUseCaseError'
import { BudgetUseCaseErrorCode } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/errors/BudgetUseCaseErrorCode'

describe('HTTP status classification for Budgeting / CostEstimate ports', () => {
  it('対象の3 Port だけが同じ input rejection policy を共有する', () => {
    for (const status of [HttpStatus.BadRequest, HttpStatus.Conflict, HttpStatus.UnprocessableEntity]) {
      expect(HttpRequestFailureStatus.isInvalidInput(status)).toBe(true)
    }
    for (const status of [undefined, HttpStatus.NotFound, 403, HttpStatus.InternalServerError]) {
      expect(HttpRequestFailureStatus.isInvalidInput(status)).toBe(false)
    }
  })

  it('3 Port の公開 Error category と cause を維持する', () => {
    const mappings = [
      { from: CostEstimateRepositoryError.from, codes: CostEstimateRepositoryErrorCode },
      { from: BudgetSettingRepositoryError.from, codes: BudgetPortErrorCode },
      { from: BudgetQueryError.from, codes: BudgetPortErrorCode },
    ]
    for (const mapping of mappings) {
      for (const [status, expected] of [
        [HttpStatus.BadRequest, mapping.codes.InvalidInput],
        [HttpStatus.Conflict, mapping.codes.InvalidInput],
        [HttpStatus.UnprocessableEntity, mapping.codes.InvalidInput],
        [HttpStatus.NotFound, mapping.codes.NotFound],
        [HttpStatus.InternalServerError, mapping.codes.Unavailable],
        [undefined, mapping.codes.Unavailable],
        [403, mapping.codes.Unexpected],
      ] as const) {
        const error = new HttpApiError(new Error('transport'), status)
        const result = mapping.from(error)
        expect(result.code).toBe(expected)
        expect(result.cause).toBe(error)
      }
    }
  })
})

describe('Shared uppercase Application error vocabulary', () => {
  it('同じ Context 意味は異なる UseCase でも同じ code を持つ', () => {
    const costFailure = CostEstimateRepositoryError.from(new HttpApiError(new Error('missing'), HttpStatus.NotFound))
    for (const from of [
      CostEstimateCreateUseCaseError.from,
      CostEstimateUpdateUseCaseError.from,
      CostEstimateRemoveUseCaseError.from,
    ]) {
      const appError = from(costFailure)
      expect(appError.code).toBe(CostEstimateUseCaseErrorCode.NotFound)
      expect(appError.cause).toBe(costFailure)
    }

    const budgetFailure = BudgetSettingRepositoryError.from(new HttpApiError(new Error('missing'), HttpStatus.NotFound))
    expect(BudgetLimitSetUseCaseError.from(budgetFailure).code).toBe(BudgetUseCaseErrorCode.NotFound)
    const budgetQueryFailure = BudgetQueryError.from(new HttpApiError(new Error('missing'), HttpStatus.NotFound))
    expect(BudgetOverviewFindUseCaseError.from(budgetQueryFailure).code).toBe(BudgetUseCaseErrorCode.NotFound)
  })

  it('公開 Error code は大文字の Named Constant Set に統一される', () => {
    for (const codes of [
      CostEstimateRepositoryErrorCode,
      CostEstimateUseCaseErrorCode,
      BudgetPortErrorCode,
      BudgetUseCaseErrorCode,
    ]) {
      for (const code of Object.values(codes)) {
        expect(code).toMatch(/^[A-Z0-9_]+$/)
      }
    }
  })
})
