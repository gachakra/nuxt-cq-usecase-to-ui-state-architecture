import { z } from 'zod'

/**
 * Server 所有の JPY transport 値。Client Domain の schema を共有しない。
 */
export const MoneySchema = z.object({
    value:    z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    currency: z.literal('JPY'),
}).strict()
