import { UseCaseError } from '~/framework/error/UseCaseError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { Errors } from '~/support/Error/Errors'
import { BudgetQueryError } from '../../infrastructure/errors/BudgetQueryError'
import { BudgetPortErrorCode } from '../../infrastructure/errors/BudgetPortErrorCode'
import { BudgetUseCaseErrorCode } from './BudgetUseCaseErrorCode'

/**
 * 予算情報の取得の失敗を安全な Application Meaning へ変換する。
 * 下位 failure は cause、相関識別子は traceId に保持する。
 */
export class BudgetOverviewFindUseCaseError extends UseCaseError {

  private constructor(
      code: BudgetUseCaseErrorCode,
      userMessage: string,
      cause: unknown
  ) {
    super({
        code,
        userMessage,
        message: 'BudgetOverviewFind failed: ' + code,
        cause,
        traceId: Errors.extractTraceId(cause)
    })
  }

  public static from(error: unknown): BudgetOverviewFindUseCaseError {
    if (error instanceof BudgetOverviewFindUseCaseError) {
      return error
    }

    if (error instanceof DomainInvariantError
        || error instanceof RangeError
        || (error instanceof BudgetQueryError
            && error.code === BudgetPortErrorCode.InvalidInput)) {

      return new BudgetOverviewFindUseCaseError(
          BudgetUseCaseErrorCode.InvalidInput,
          '予算情報の取得に必要な入力を確認してください。',
          error
      )
    }
    if (error instanceof BudgetQueryError
        && error.code === BudgetPortErrorCode.NotFound) {

      return new BudgetOverviewFindUseCaseError(
          BudgetUseCaseErrorCode.NotFound,
          '対象の旅行プランまたは見積が見つかりません。',
          error
      )
    }
    if (error instanceof BudgetQueryError
        && (error.code === BudgetPortErrorCode.Unavailable
            || error.code === BudgetPortErrorCode.InvalidResponse)) {

      return new BudgetOverviewFindUseCaseError(
          BudgetUseCaseErrorCode.Unavailable,
          '予算情報の取得ができませんでした。再試行してください。',
          error
      )
    }

    return new BudgetOverviewFindUseCaseError(
        BudgetUseCaseErrorCode.Unexpected,
        '予算情報の取得ができませんでした。',
        error
    )
  }
}
