import { RepositoryError } from '~/framework/error/RepositoryError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { HttpRequestFailureStatus } from '~/contexts/TravelPlanner/shared/infrastructure/HttpRequestFailureStatus'
import { BudgetPortErrorCode } from './BudgetPortErrorCode'

/**
 * BudgetSettingRepositoryError が公開する Port 固有の失敗分類。HTTP detail は Application へ流さない。
 */
export type BudgetSettingRepositoryErrorCode = BudgetPortErrorCode

/**
 * 任意上限の保存境界で失敗を分類する。Application の安全な文言への変換は UseCase が所有する。
 */
export class BudgetSettingRepositoryError extends RepositoryError<BudgetSettingRepositoryErrorCode> {

  private constructor(code: BudgetSettingRepositoryErrorCode, cause: unknown) {
    super(
        code,
        'BudgetSettingRepositoryError: ' + code,
        cause
    )
  }

  public static from(error: unknown): BudgetSettingRepositoryError {
    if (error instanceof BudgetSettingRepositoryError) {
      return error
    }
    // 応答の Plan identity と Money の既知の違反を、保存入力の failure と区別する。
    if (error instanceof ApiResponseMappingError) {
      const cause = error.cause
      if (cause instanceof DomainInvariantError
          && (cause.code === 'inconsistent-budget-setting-response'
              || cause.code === 'invalid-money')) {
        return new BudgetSettingRepositoryError(BudgetPortErrorCode.InvalidResponse, error)
      }
      return new BudgetSettingRepositoryError(BudgetPortErrorCode.Unexpected, error)
    }

    if (error instanceof ApiResponseSchemaContractError || error instanceof DomainInvariantError) {
      return new BudgetSettingRepositoryError(BudgetPortErrorCode.InvalidResponse, error)
    }
    if (error instanceof ApiRequestSchemaContractError || error instanceof RangeError) {
      return new BudgetSettingRepositoryError(BudgetPortErrorCode.InvalidInput, error)
    }
    if (error instanceof HttpApiError) {
      if (error.status === HttpStatus.NotFound) {
        return new BudgetSettingRepositoryError(BudgetPortErrorCode.NotFound, error)
      }
      if (HttpRequestFailureStatus.isInvalidInput(error.status)) {
        return new BudgetSettingRepositoryError(BudgetPortErrorCode.InvalidInput, error)
      }
      if (error.status === undefined || error.status >= HttpStatus.InternalServerError) {
        return new BudgetSettingRepositoryError(BudgetPortErrorCode.Unavailable, error)
      }
    }
    return new BudgetSettingRepositoryError(BudgetPortErrorCode.Unexpected, error)
  }
}
