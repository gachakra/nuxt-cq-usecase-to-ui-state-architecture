import { z } from 'zod'

import { PlaceResponseSchema } from './PlaceResponseSchema'
import { TravelPlanResponseSchema } from './TravelPlanResponseSchema'
import { TravelPlanVisitResponseSchema } from './TravelPlanVisitResponseSchema'

/**
 * GET Find 専用の Server egress。保存値を変えず、登録済み Visit の Place を必須で公開する。
 * Client の Zod / Domain とは独立した Server boundary の契約。
 */
export const TravelPlanFindResponseSchema = TravelPlanResponseSchema.extend({
    visits: z.array(TravelPlanVisitResponseSchema.extend({ place: PlaceResponseSchema })),
})
