import { UseCaseError } from '~/framework/error/UseCaseError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { Errors } from '~/support/Error/Errors'
import { CostEstimateRepositoryError, CostEstimateRepositoryErrorCode } from '../../infrastructure/errors/CostEstimateRepositoryError'
import { CostEstimateUseCaseErrorCode } from './CostEstimateUseCaseErrorCode'

/**
 * 見積の削除の失敗を安全な Application Meaning へ変換する。
 * 下位 failure は cause、相関識別子は traceId に保持する。
 */
export class CostEstimateRemoveUseCaseError extends UseCaseError {

  private constructor(
      code: CostEstimateUseCaseErrorCode,
      userMessage: string,
      cause: unknown
  ) {
    super({ code, userMessage, message: 'CostEstimateRemove failed: ' + code, cause, traceId: Errors.extractTraceId(cause) })
  }

  public static from(error: unknown): CostEstimateRemoveUseCaseError {
    if (error instanceof CostEstimateRemoveUseCaseError) {
      return error
    }

    if (error instanceof DomainInvariantError
        || error instanceof RangeError
        || (error instanceof CostEstimateRepositoryError
            && error.code === CostEstimateRepositoryErrorCode.InvalidInput)) {

      return new CostEstimateRemoveUseCaseError(
          CostEstimateUseCaseErrorCode.InvalidInput,
          '見積の削除に必要な入力を確認してください。',
          error
      )
    }
    if (error instanceof CostEstimateRepositoryError
        && error.code === CostEstimateRepositoryErrorCode.NotFound) {

      return new CostEstimateRemoveUseCaseError(
          CostEstimateUseCaseErrorCode.NotFound,
          '対象の旅行プランまたは見積が見つかりません。',
          error
      )
    }
    if (error instanceof CostEstimateRepositoryError
        && (error.code === CostEstimateRepositoryErrorCode.Unavailable
            || error.code === CostEstimateRepositoryErrorCode.InvalidResponse)) {

      return new CostEstimateRemoveUseCaseError(
          CostEstimateUseCaseErrorCode.Unavailable,
          '見積の削除ができませんでした。再試行してください。',
          error
      )
    }
    return new CostEstimateRemoveUseCaseError(
        CostEstimateUseCaseErrorCode.Unexpected,
        '見積の削除ができませんでした。',
        error
    )
  }
}
