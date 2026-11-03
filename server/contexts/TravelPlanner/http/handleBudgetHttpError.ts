import { z } from 'zod'
import type { H3Event } from 'h3'
import { CostEstimateStoreError } from '../persistence/CostEstimateStore'
import { createTracedHttpError } from './createTracedHttpError'

/**
 * 新規 Budget / CostEstimate API の失敗を安全な transport vocabulary へ変換する。
 * Domain の入力失敗・存在・関連不正と Server の参照整合性不良を区別する。
 */
export function handleBudgetHttpError(event: H3Event, error: unknown): never {
  if (error instanceof z.ZodError) {
    throw createTracedHttpError(event, {
        code:          'INVALID_BUDGET_REQUEST',
        error,
        publicMessage: 'The request body is invalid.',
        statusCode:    422,
        statusMessage: 'Invalid request',
        subject:       'Budgeting',
    })
  }
  if (error instanceof CostEstimateStoreError) {
    const missing = error.kind === 'not-found' || error.kind === 'plan-not-found'
    const internal = error.kind === 'inconsistent'
    throw createTracedHttpError(event, {
        code:          `BUDGET_${error.kind.toUpperCase().replaceAll('-', '_')}`,
        error,
        publicMessage: missing
            ? 'The requested plan or estimate was not found.'
            : internal
                ? 'The budget could not be loaded.'
                : 'The amount or selected visit is invalid.',
        statusCode:    missing
            ? 404
            : internal
                ? 500
                : 422,
        statusMessage: missing
            ? 'Not found'
            : internal
                ? 'Budget unavailable'
                : 'Invalid budget values',
        subject:       'Budgeting',
    })
  }
  throw error
}
