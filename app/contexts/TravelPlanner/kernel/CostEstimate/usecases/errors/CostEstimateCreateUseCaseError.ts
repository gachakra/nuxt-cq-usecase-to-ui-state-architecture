import { UseCaseError } from '~/framework/error/UseCaseError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { Errors } from '~/support/Error/Errors'
import { CostEstimateRepositoryError } from '../../infrastructure/errors/CostEstimateRepositoryError'

/**
 * 見積の登録の失敗を安全な Application Meaning へ変換する。
 * 下位 failure は cause、相関識別子は traceId に保持する。
 */
export class CostEstimateCreateUseCaseError extends UseCaseError {

  private constructor(
      code: string,
      userMessage: string,
      cause: unknown
  ) {
    super({
        code,
        userMessage,
        message: 'CostEstimateCreate failed: ' + code,
        cause,
        traceId: Errors.extractTraceId(cause)
    })
  }

  public static from(error: unknown): CostEstimateCreateUseCaseError {
    if (error instanceof CostEstimateCreateUseCaseError) {
      return error
    }

    if (error instanceof DomainInvariantError
        || error instanceof RangeError
        || (error instanceof CostEstimateRepositoryError
            && error.code === 'invalid-input')) {

      return new CostEstimateCreateUseCaseError(
          'COSTESTIMATECREATE_INVALID_INPUT',
          '見積の登録に必要な入力を確認してください。',
          error
      )
    }
    if (error instanceof CostEstimateRepositoryError
        && error.code === 'not-found') {

      return new CostEstimateCreateUseCaseError(
          'COSTESTIMATECREATE_NOT_FOUND',
          '対象の旅行プランまたは見積が見つかりません。',
          error
      )
    }
    if (error instanceof CostEstimateRepositoryError
        && (error.code === 'unavailable'
            || error.code === 'invalid-response')) {

      return new CostEstimateCreateUseCaseError(
          'COSTESTIMATECREATE_UNAVAILABLE',
          '見積の登録ができませんでした。再試行してください。',
          error
      )
    }
    return new CostEstimateCreateUseCaseError(
        'COSTESTIMATECREATE_UNEXPECTED',
        '見積の登録ができませんでした。',
        error
    )
  }
}
