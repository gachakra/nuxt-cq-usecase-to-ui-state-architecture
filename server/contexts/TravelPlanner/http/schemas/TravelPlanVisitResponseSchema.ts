import { z } from 'zod'

import { TravelPlanVisitIdSchema } from './TravelPlanVisitIdSchema'
import { PlaceIdSchema } from './PlaceIdSchema'

/**
 * Plan ID は URL context が所有するため、Server egress は 安定 Visit ID と Place ID を返す。
 */
export const TravelPlanVisitResponseSchema = z.object({ id: TravelPlanVisitIdSchema, place_id: PlaceIdSchema })
    .strict()
