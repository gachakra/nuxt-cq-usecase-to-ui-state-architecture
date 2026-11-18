import { z } from 'zod'

import { PlaceIdSchema } from './PlaceIdSchema'

/**
 * Server egress の場所 DTO。Client 側 schema と独立して外部公開値を検証する。
 */
export const PlaceResponseSchema = z.object({
    id:       PlaceIdSchema,
    name:     z.string().min(1),
    locality: z.string().min(1),
})
    .strict()
