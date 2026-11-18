import { z } from 'zod'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlanResponseSchema } from './TravelPlanResponseSchema'
import { TravelPlanVisitResponseSchema } from './TravelPlanVisitResponseSchema'

/**
 * Find 専用の Client ingress。関連 Place はこの応答の必須 Transport 契約として検証する。
 * 他 Kernel の Infrastructure Schema には依存せず、公開 Domain ID の文法だけを参照する。
 * ID 間の意味的な一致は Mapper / Domain が検証し、Invariant Error の cause を保持する。
 */
export const TravelPlanFindResponseSchema = TravelPlanResponseSchema.extend({
    visits: z.array(TravelPlanVisitResponseSchema.extend({
        place: z.object({
            id:        z.string().refine(PlaceId.isValid, 'Expected a lowercase canonical UUID v7.'),
            name:      z.string().min(1),
            locality:  z.string().min(1),
            region_id: z.custom<RegionId>(RegionId.isValid, 'Expected a known region ID.'),
        })
            .strict(),
    })),
})

/**
 * GET 検証後の Transport 表現。Domain / UseCase Output とは区別する。
 */
export type TravelPlanFindResponse = z.infer<typeof TravelPlanFindResponseSchema>
