import { CurrencyCode } from './CurrencyCode'
import { DomainInvariantError } from '../errors/DomainInvariantError'

/**
 * 見積・上限の非負整数金額。負の残額はこの概念へ押し込まない。
 * plain data のため SSR payload を越えても同じ値として扱える。
 */
export interface Money {

  readonly amount: number

  readonly currency: CurrencyCode
}

/**
 * JPY の円整数と安全な加算を所有する。通貨換算は行わない。
 */
export const Money = {

    create(amount: number, currency: CurrencyCode = CurrencyCode.JPY): Money {

      if (!Number.isSafeInteger(amount)
          || amount < 0
          || currency !== CurrencyCode.JPY) {

        throw new DomainInvariantError(
            'invalid-money',
            'Money must be a nonnegative safe integer in JPY.')
      }

      return { amount, currency }
    },

    sum(values: readonly Money[]): Money {

      let total = 0

      for (const value of values) {
        const money = Money.create(value.amount, value.currency)
        total += money.amount

        if (!Number.isSafeInteger(total)) {
          throw new DomainInvariantError(
              'money-overflow',
              'The sum exceeds the safe integer range.')
        }
      }

      return Money.create(total)
    },
} as const
