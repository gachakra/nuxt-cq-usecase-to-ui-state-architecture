/**
 * Budgeting の Read Port / Setting Repository が公開する共通 Error vocabulary。
 *
 * 同じ Application Meaning を指す code を Port 間で共有する。
 * Port の Error class は別々に維持し、original cause / traceId を保つ。
 */
export const BudgetPortErrorCode = {
    NotFound:        'BUDGET_NOT_FOUND',
    InvalidInput:    'INVALID_BUDGET_REQUEST',
    InvalidResponse: 'INVALID_BUDGET_RESPONSE',
    Unavailable:     'BUDGET_UNAVAILABLE',
    Unexpected:      'BUDGET_PORT_UNEXPECTED',
} as const

export type BudgetPortErrorCode =
    typeof BudgetPortErrorCode[keyof typeof BudgetPortErrorCode]
