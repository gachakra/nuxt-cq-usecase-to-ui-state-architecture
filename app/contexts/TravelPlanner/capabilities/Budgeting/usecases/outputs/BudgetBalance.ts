import type { CurrencyCode } from '../../../../shared/domain/CurrencyCode'

/**
 * 上限から見積合計を引いた符号付き残額。非負 Money の invariant と区別する。
 */
export interface BudgetBalance {

  readonly amount: number

  readonly currency: CurrencyCode
}
