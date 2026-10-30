import { z } from 'zod'

import { PlaceIdSchema } from './PlaceIdSchema'

/**
 * Server ingress。unknown field や body 内 Plan ID、Provider ID は受け付けない。
 */
export const TravelPlanVisitAddRequestSchema = z.object({ place_id: PlaceIdSchema })
    .strict()
