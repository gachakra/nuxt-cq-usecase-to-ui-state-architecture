import { UseCaseError } from '~/framework/error/UseCaseError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { Errors } from '~/support/Error/Errors'
import { BudgetSettingRepositoryError } from '../../infrastructure/errors/BudgetSettingRepositoryError'
import { BudgetPortErrorCode } from '../../infrastructure/errors/BudgetPortErrorCode'
import { BudgetUseCaseErrorCode } from './BudgetUseCaseErrorCode'

/**
 * 予算上限の設定の失敗を安全な Application Meaning へ変換する。
 * 下位 failure は cause、相関識別子は traceId に保持する。
 */
export class BudgetLimitSetUseCaseError extends UseCaseError {

  private constructor(
      code: BudgetUseCaseErrorCode,
      userMessage: string,
      cause: unknown
  ) {
    super({
        code,
        userMessage,
        message: 'BudgetLimitSet failed: ' + code,
        cause,
        traceId: Errors.extractTraceId(cause)
    })
  }

  public static from(error: unknown): BudgetLimitSetUseCaseError {
    if (error instanceof BudgetLimitSetUseCaseError) {
      return error
    }

    if (error instanceof DomainInvariantError
        || error instanceof RangeError
        || (error instanceof BudgetSettingRepositoryError
            && error.code === BudgetPortErrorCode.InvalidInput)) {

      return new BudgetLimitSetUseCaseError(
          BudgetUseCaseErrorCode.InvalidInput,
          '予算上限の設定に必要な入力を確認してください。',
          error
      )
    }
    if (error instanceof BudgetSettingRepositoryError
        && error.code === BudgetPortErrorCode.NotFound) {

      return new BudgetLimitSetUseCaseError(
          BudgetUseCaseErrorCode.NotFound,
          '対象の旅行プランまたは見積が見つかりません。',
          error
      )
    }
    if (error instanceof BudgetSettingRepositoryError
        && (error.code === BudgetPortErrorCode.Unavailable
            || error.code === BudgetPortErrorCode.InvalidResponse)) {

      return new BudgetLimitSetUseCaseError(
          BudgetUseCaseErrorCode.Unavailable,
          '予算上限の設定ができませんでした。再試行してください。',
          error
      )
    }

    return new BudgetLimitSetUseCaseError(
        BudgetUseCaseErrorCode.Unexpected,
        '予算上限の設定ができませんでした。',
        error
    )
  }
}
