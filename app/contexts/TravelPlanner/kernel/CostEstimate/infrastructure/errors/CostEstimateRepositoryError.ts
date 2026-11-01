import { RepositoryError } from '~/contexts/TravelPlanner/shared/errors/RepositoryError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'

/**
 * CostEstimateRepositoryError が公開する Port 固有の失敗分類。HTTP detail は Application へ流さない。
 */
export type CostEstimateRepositoryErrorCode = 'not-found' | 'invalid-input' | 'invalid-response' | 'unavailable' | 'unexpected'

/**
 * 見積 persistence の失敗。HTTP の詳細は cause に閉じ込め、UseCase が操作の意味へ変換する。
 */
export class CostEstimateRepositoryError extends RepositoryError<CostEstimateRepositoryErrorCode> {

  private constructor(code: CostEstimateRepositoryErrorCode, cause: unknown) {
    super(
        code,
        'CostEstimateRepositoryError: ' + code,
        cause
    )
  }

  public static from(error: unknown): CostEstimateRepositoryError {
    if (error instanceof CostEstimateRepositoryError) {
      return error
    }

    if (error instanceof ApiResponseSchemaContractError || error instanceof DomainInvariantError) {
      return new CostEstimateRepositoryError('invalid-response', error)
    }
    if (error instanceof ApiRequestSchemaContractError || error instanceof RangeError) {
      return new CostEstimateRepositoryError('invalid-input', error)
    }
    if (error instanceof HttpApiError) {
      if (error.status === 404) {
        return new CostEstimateRepositoryError('not-found', error)
      }
      if (error.status === 400 || error.status === 409 || error.status === 422) {
        return new CostEstimateRepositoryError('invalid-input', error)
      }
      if (error.status === undefined || error.status >= 500) {
        return new CostEstimateRepositoryError('unavailable', error)
      }
    }
    return new CostEstimateRepositoryError('unexpected', error)
  }
}
