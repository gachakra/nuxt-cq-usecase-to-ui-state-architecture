import { RepositoryError } from '~/framework/error/RepositoryError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { HttpRequestFailureStatus } from '~/contexts/TravelPlanner/shared/infrastructure/HttpRequestFailureStatus'

/**
 * CostEstimateRepositoryError が公開する Port 固有の失敗分類。HTTP detail は Application へ流さない。
 */
export const CostEstimateRepositoryErrorCode = {
  NotFound:        'COST_ESTIMATE_NOT_FOUND',
  InvalidInput:    'INVALID_COST_ESTIMATE_REQUEST',
  InvalidResponse: 'INVALID_COST_ESTIMATE_RESPONSE',
  Unavailable:     'COST_ESTIMATE_UNAVAILABLE',
  Unexpected:      'COST_ESTIMATE_REPOSITORY_UNEXPECTED',
} as const

export type CostEstimateRepositoryErrorCode =
    typeof CostEstimateRepositoryErrorCode[keyof typeof CostEstimateRepositoryErrorCode]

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

    // Response mapping の direct cause と既存の具体的な診断 code を照合する。
    // 未知の RangeError 等をユーザー入力の不備へ変換しない。
    if (error instanceof ApiResponseMappingError) {
      const cause = error.cause
      if (cause instanceof DomainInvariantError
          && (cause.code === 'inconsistent-estimate-response'
              || cause.code === 'invalid-cost-estimate-name'
              || cause.code === 'invalid-money')) {
        return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.InvalidResponse, error)
      }
      return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.Unexpected, error)
    }

    if (error instanceof ApiResponseSchemaContractError || error instanceof DomainInvariantError) {
      return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.InvalidResponse, error)
    }
    if (error instanceof ApiRequestSchemaContractError || error instanceof RangeError) {
      return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.InvalidInput, error)
    }
    if (error instanceof HttpApiError) {
      if (error.status === HttpStatus.NotFound) {
        return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.NotFound, error)
      }
      if (HttpRequestFailureStatus.isInvalidInput(error.status)) {
        return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.InvalidInput, error)
      }
      if (error.status === undefined || error.status >= HttpStatus.InternalServerError) {
        return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.Unavailable, error)
      }
    }
    return new CostEstimateRepositoryError(CostEstimateRepositoryErrorCode.Unexpected, error)
  }
}
