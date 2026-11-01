import { UseCaseError } from '~/framework/error/UseCaseError'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { Errors } from '~/support/Error/Errors'
import { BudgetQueryError } from '../../infrastructure/errors/BudgetQueryError'

/**
 * 予算情報の取得の失敗を安全な Application Meaning へ変換する。
 * 下位 failure は cause、相関識別子は traceId に保持する。
 */
export class BudgetOverviewFindUseCaseError extends UseCaseError {

  private constructor(
      code: string,
      userMessage: string,
      cause: unknown
  ) {
    super({ code, userMessage, message: 'BudgetOverviewFind failed: ' + code, cause, traceId: Errors.extractTraceId(cause) })
  }

  public static from(error: unknown): BudgetOverviewFindUseCaseError {
    if (error instanceof BudgetOverviewFindUseCaseError) {
      return error
    }

    if (error instanceof DomainInvariantError || error instanceof RangeError
        || (error instanceof BudgetQueryError && error.code === 'invalid-input')) {
      return new BudgetOverviewFindUseCaseError(
          'BUDGETOVERVIEWFIND_INVALID_INPUT',
          '予算情報の取得に必要な入力を確認してください。',
          error
      )
    }
    if (error instanceof BudgetQueryError && error.code === 'not-found') {
      return new BudgetOverviewFindUseCaseError(
          'BUDGETOVERVIEWFIND_NOT_FOUND',
          '対象の旅行プランまたは見積が見つかりません。',
          error
      )
    }
    if (error instanceof BudgetQueryError && (error.code === 'unavailable' || error.code === 'invalid-response')) {
      return new BudgetOverviewFindUseCaseError(
          'BUDGETOVERVIEWFIND_UNAVAILABLE',
          '予算情報の取得ができませんでした。再試行してください。',
          error
      )
    }
    return new BudgetOverviewFindUseCaseError(
        'BUDGETOVERVIEWFIND_UNEXPECTED',
        '予算情報の取得ができませんでした。',
        error
    )
  }
}
