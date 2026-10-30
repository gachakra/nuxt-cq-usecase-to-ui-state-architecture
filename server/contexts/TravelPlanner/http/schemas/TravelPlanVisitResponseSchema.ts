import { z } from 'zod'

import { PlaceIdSchema } from './PlaceIdSchema'

/**
 * Plan ID は URL context が所有するため、Server egress は Place ID だけを返す。
 */
export const TravelPlanVisitResponseSchema = z.object({ place_id: PlaceIdSchema })
    .strict()
