import { validate, version } from 'uuid'

declare const costEstimateIdBrand: unique symbol

/**
 * Server が新規見積の保存時に発行する、小文字 canonical UUID v7。
 */
export type CostEstimateId = string & { readonly [costEstimateIdBrand]: 'CostEstimateId' }

/**
 * 識別子の受理形式を所有する。発行・存在確認・URL encoding は各境界へ委ねる。
 */
export const CostEstimateId = {

    isValid(value: unknown): value is CostEstimateId {

      return typeof value === 'string'
          && value.length === 36
          && value === value.toLowerCase()
          && validate(value)
          && version(value) === 7
    },

    parse(value: string): CostEstimateId {
      if (!CostEstimateId.isValid(value)) {
        throw new RangeError('Cost estimate ID must be a lowercase canonical UUID v7.')
      }
      return value
    },
} as const
