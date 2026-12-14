import { ReadPortError } from '~/framework/error/ReadPortError'
import { Errors } from '~/support/Error/Errors'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { HttpRequestFailureStatus } from '~/contexts/TravelPlanner/shared/infrastructure/HttpRequestFailureStatus'
import { BudgetPortErrorCode } from './BudgetPortErrorCode'

/**
 * BudgetQueryError が公開する Port 固有の失敗分類。HTTP detail は Application へ流さない。
 */
export type BudgetQueryErrorCode = BudgetPortErrorCode

/**
 * 複合取得 Port 固有の失敗。Repository の保存エラーとは区別し、下位 cause / trace を保つ。
 */
export class BudgetQueryError extends ReadPortError {

  public readonly code: BudgetQueryErrorCode

  private constructor(code: BudgetQueryErrorCode, cause: unknown) {
    super({
      message: 'BudgetQueryError: ' + code,
      cause,
      traceId: Errors.extractTraceId(cause)
    })
    this.code = code
  }

  public static from(error: unknown): BudgetQueryError {

    if (error instanceof BudgetQueryError) {
      return error
    }
    // 複合 snapshot 固有の整合性と構成 Kernel の既知の invariant だけを
    // InvalidResponse に変換する。未知の mapping failure は Unexpected。
    if (error instanceof ApiResponseMappingError) {
      const cause = error.cause
      if (cause instanceof TravelPlanInvariantError
          && (cause.code === TravelPlanInvariantErrorCode.InvalidTitleLength
              || cause.code === TravelPlanInvariantErrorCode.InvalidDestinationRegions
              || cause.code === TravelPlanInvariantErrorCode.InvalidVisitPlace
              || cause.code === TravelPlanInvariantErrorCode.VisitParentMismatch
              || cause.code === TravelPlanInvariantErrorCode.DuplicateVisit
              || cause.code === TravelPlanInvariantErrorCode.DuplicateVisitId
              || cause.code === TravelPlanInvariantErrorCode.VisitPlaceMismatch)) {
        return new BudgetQueryError(BudgetPortErrorCode.InvalidResponse, error)
      }
      if (cause instanceof DomainInvariantError
          && (cause.code === 'inconsistent-budget-response'
              || cause.code === 'invalid-cost-estimate-name'
              || cause.code === 'invalid-money'
              || cause.code === 'money-overflow')) {
        return new BudgetQueryError(BudgetPortErrorCode.InvalidResponse, error)
      }
      return new BudgetQueryError(BudgetPortErrorCode.Unexpected, error)
    }

    if (error instanceof ApiResponseSchemaContractError || error instanceof DomainInvariantError) {
      return new BudgetQueryError(BudgetPortErrorCode.InvalidResponse, error)
    }
    if (error instanceof ApiRequestSchemaContractError || error instanceof RangeError) {
      return new BudgetQueryError(BudgetPortErrorCode.InvalidInput, error)
    }
    if (error instanceof HttpApiError) {
      if (error.status === HttpStatus.NotFound) {
        return new BudgetQueryError(BudgetPortErrorCode.NotFound, error)
      }
      if (HttpRequestFailureStatus.isInvalidInput(error.status)) {
        return new BudgetQueryError(BudgetPortErrorCode.InvalidInput, error)
      }
      if (error.status === undefined || error.status >= HttpStatus.InternalServerError) {
        return new BudgetQueryError(BudgetPortErrorCode.Unavailable, error)
      }
    }
    return new BudgetQueryError(BudgetPortErrorCode.Unexpected, error)
  }
}
