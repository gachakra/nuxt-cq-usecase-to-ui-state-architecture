import { z } from 'zod'

import { PlaceId } from '../../domain/ids/PlaceId'

/**
 * Client HTTP boundary が所有する場所の transport 契約。Server schema は別に所有する。
 */
export const PlaceResponseSchema = z.object({
    id:       z.string().refine(PlaceId.isValid, 'Expected a lowercase canonical UUID v7.'),
    name:     z.string().min(1),
    locality: z.string().min(1),
})
    .strict()

/**
 * Domain へ写す前の検証済み transport representation。
 */
export type PlaceResponse = z.infer<typeof PlaceResponseSchema>
