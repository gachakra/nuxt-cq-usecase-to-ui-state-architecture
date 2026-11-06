import { HttpStatus } from '~/support/Http/HttpStatus'

/**
 * CostEstimate / Budgeting HTTP Port で入力拒否として扱う status の分類。
 *
 * 409 は一般には競合を表すため、Support の汎用 HTTP 判定にはしない。
 * 現在の 3 Port が共有する transport-to-application error mapping policy。
 */
export const HttpRequestFailureStatus = {

    isInvalidInput(status: number | undefined): boolean {
      return status === HttpStatus.BadRequest
          || status === HttpStatus.Conflict
          || status === HttpStatus.UnprocessableEntity
    },
} as const
