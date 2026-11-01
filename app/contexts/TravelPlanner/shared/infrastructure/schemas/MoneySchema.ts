import { z } from 'zod'

/**
 * Client transport boundary の通貨値。Domain Money とは明示 Mapper で変換する。
 */
export const MoneySchema = z.object({
    value:    z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    currency: z.literal('JPY'),
}).strict()
