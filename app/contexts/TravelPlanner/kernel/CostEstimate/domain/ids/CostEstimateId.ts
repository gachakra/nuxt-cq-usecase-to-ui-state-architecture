import { validate, version } from 'uuid'

declare const costEstimateIdBrand: unique symbol

/**
 * Server が新規見積の保存時に発行する、小文字 canonical UUID v7。
 */
export type CostEstimateId = string & { readonly [costEstimateIdBrand]: 'CostEstimateId' }

export const CostEstimateId = {
    isValid(value: unknown): value is CostEstimateId {
      return typeof value === 'string' && value.length === 36
          && value === value.toLowerCase() && validate(value) && version(value) === 7
    },
    parse(value: string): CostEstimateId {
      if (!CostEstimateId.isValid(value)) throw new RangeError('Cost estimate ID must be a lowercase canonical UUID v7.')
      return value
    },
} as const
