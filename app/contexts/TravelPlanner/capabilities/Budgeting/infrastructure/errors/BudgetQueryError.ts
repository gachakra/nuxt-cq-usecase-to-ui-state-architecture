import { AppError } from '~/framework/error/AppError'
import { Errors } from '~/support/Error/Errors'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'

/**
 * BudgetQueryError が公開する Port 固有の失敗分類。HTTP detail は Application へ流さない。
 */
export type BudgetQueryErrorCode = 'not-found' | 'invalid-input' | 'invalid-response' | 'unavailable' | 'unexpected'

/**
 * 複合取得 Port 固有の失敗。Repository の保存エラーとは区別し、下位 cause / trace を保つ。
 */
export class BudgetQueryError extends AppError {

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
    if (error instanceof ApiResponseSchemaContractError || error instanceof DomainInvariantError) {
      return new BudgetQueryError('invalid-response', error)
    }
    if (error instanceof ApiRequestSchemaContractError || error instanceof RangeError) {
      return new BudgetQueryError('invalid-input', error)
    }
    if (error instanceof HttpApiError) {
      if (error.status === 404) {
        return new BudgetQueryError('not-found', error)
      }
      if (error.status === 400 || error.status === 409 || error.status === 422) {
        return new BudgetQueryError('invalid-input', error)
      }
      if (error.status === undefined || error.status >= 500) {
        return new BudgetQueryError('unavailable', error)
      }
    }
    return new BudgetQueryError('unexpected', error)
  }
}
