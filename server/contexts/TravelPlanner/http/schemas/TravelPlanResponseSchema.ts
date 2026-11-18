import { z } from 'zod'
import { TravelPlanVisitResponseSchema } from './TravelPlanVisitResponseSchema'

import { StoredTravelPlanStatus } from '../../persistence/StoredTravelPlanStatus'
import { TravelPlanIdSchema } from './TravelPlanIdSchema'
import { DestinationRegionIdsSchema } from './DestinationRegionIdsSchema'

/**
 * TravelPlan API の Server egress contract。Client Context の schema は参照しない。
 * description の presence を保持し、Store の値を JSON response として検証する。
 */
export const TravelPlanResponseSchema = z.object({
    id:                     TravelPlanIdSchema,
    status:                 z.enum([StoredTravelPlanStatus.Draft, StoredTravelPlanStatus.Ready]),
    title:                  z.string()
        .min(1)
        .max(80),
    destination_region_ids: DestinationRegionIdsSchema,
    start_date:             z.iso.date(),
    end_date:               z.iso.date(),
    description:            z.string()
        .nullable()
        .optional(),
    highlights:             z.array(z.string().min(1)),
    visits:                 z.array(TravelPlanVisitResponseSchema),
})
    .strict()
