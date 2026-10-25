import { z } from 'zod'

import { TravelPlanResponseSchema } from './TravelPlanResponseSchema'

/**
 * 全件一覧の Client transport contract。各要素も ID / value / presence を検証する。
 */
export const TravelPlanListResponseSchema = z.array(TravelPlanResponseSchema)
