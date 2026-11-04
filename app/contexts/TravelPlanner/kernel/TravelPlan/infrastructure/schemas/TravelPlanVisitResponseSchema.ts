import { z } from 'zod'

import { TravelPlanVisitId } from '../../domain/ids/TravelPlanVisitId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

/**
 * Visit の小さな transport DTO。Plan ID は検証済みの呼出し context から補う。
 * Place 公開 ID module への value import は今回の限定的な実証範囲。
 */
export const TravelPlanVisitResponseSchema = z.object({
    id:       z.string().refine(TravelPlanVisitId.isValid),
    place_id: z.string().refine(PlaceId.isValid, 'Expected a lowercase canonical UUID v7.'),
})
    .strict()

export type TravelPlanVisitResponse = z.infer<typeof TravelPlanVisitResponseSchema>
