/**
 * 予算の Read / Command UseCase が共有する Application failure meaning。
 *
 * UI 向けの userMessage は各 Concrete UseCaseError が所有する。
 * Budget Port の Error Code との解釈はそれぞれの from() が行う。
 */
export const BudgetUseCaseErrorCode = {
    InvalidInput: 'INVALID_BUDGET_INPUT',
    NotFound:     'BUDGET_NOT_FOUND',
    Unavailable:  'BUDGET_UNAVAILABLE',
    Unexpected:   'BUDGET_UNEXPECTED',
} as const

export type BudgetUseCaseErrorCode =
    typeof BudgetUseCaseErrorCode[keyof typeof BudgetUseCaseErrorCode]
