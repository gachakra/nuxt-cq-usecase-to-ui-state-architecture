import { z } from 'zod'

/**
 * Server 所有の Place ID 形式。Client の Domain / transport schema を共有しない。
 * 正形式の未知 ID を拒否せず、存在確認は persistence へ任せる。
 */
export const PlaceIdSchema = z.uuidv7()
    .length(36)
    .refine(
        value => value === value.toLowerCase(),
        'Place ID must be lowercase.',
    )
