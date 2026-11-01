import { RepositoryError } from '~/contexts/TravelPlanner/shared/errors/RepositoryError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'

/**
 * BudgetSettingRepositoryError が公開する Port 固有の失敗分類。HTTP detail は Application へ流さない。
 */
export type BudgetSettingRepositoryErrorCode = 'not-found' | 'invalid-input' | 'invalid-response' | 'unavailable' | 'unexpected'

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
    if (error instanceof ApiResponseSchemaContractError || error instanceof DomainInvariantError) {
      return new BudgetSettingRepositoryError('invalid-response', error)
    }
    if (error instanceof ApiRequestSchemaContractError || error instanceof RangeError) {
      return new BudgetSettingRepositoryError('invalid-input', error)
    }
    if (error instanceof HttpApiError) {
      if (error.status === 404) {
        return new BudgetSettingRepositoryError('not-found', error)
      }
      if (error.status === 400 || error.status === 409 || error.status === 422) {
        return new BudgetSettingRepositoryError('invalid-input', error)
      }
      if (error.status === undefined || error.status >= 500) {
        return new BudgetSettingRepositoryError('unavailable', error)
      }
    }
    return new BudgetSettingRepositoryError('unexpected', error)
  }
}
