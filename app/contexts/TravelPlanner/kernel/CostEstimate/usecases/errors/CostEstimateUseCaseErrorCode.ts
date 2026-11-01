/**
 * 見積操作が共有する Application-level failure meaning。
 *
 * Create / Update / Remove は操作別の userMessage を持つが、同じ失敗分類は
 * 同じ code として公開する。Infrastructure の分類・original cause は変換時に保持する。
 */
export const CostEstimateUseCaseErrorCode = {
    InvalidInput: 'INVALID_COST_ESTIMATE_INPUT',
    NotFound:     'COST_ESTIMATE_NOT_FOUND',
    Unavailable:  'COST_ESTIMATE_UNAVAILABLE',
    Unexpected:   'COST_ESTIMATE_UNEXPECTED',
} as const

export type CostEstimateUseCaseErrorCode =
    typeof CostEstimateUseCaseErrorCode[keyof typeof CostEstimateUseCaseErrorCode]
