import { z } from 'zod'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

/**
 * 関係追加の Client ingress contract。存在確認は Server に任せ、未知 ID を形式で拒否しない。
 */
export const TravelPlanVisitAddRequestSchema = z.object({
    place_id: z.string().refine(PlaceId.isValid, 'Expected a lowercase canonical UUID v7.'),
})
    .strict()
