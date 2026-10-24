import { z } from 'zod'

import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitResponseSchema } from './TravelPlanVisitResponseSchema'

/**
 * 旅行プランの Response contract。description の absence / null / 文字列を受理する。
 * null の内部値への変換は Mapper が所有し、Schema は presence を変更しない。
 */
export const TravelPlanResponseSchema = z.object({
  description: z.string().nullable().optional(),
  destination: z.string().min(1),
  end_date: z.iso.date(),
  highlights: z.array(z.string().min(1)),
  id: z.string().refine(TravelPlanId.isValid, 'Expected a lowercase canonical UUID v7.'),
  start_date: z.iso.date(),
  status: z.enum([
    TravelPlanStatus.Draft,
    TravelPlanStatus.Ready,
  ]),
  title: z.string().min(1).max(80),
  visits: z.array(TravelPlanVisitResponseSchema),
}).strict()

/**
 * Validated transport representation inferred from TravelPlanResponseSchema.
 */
export type TravelPlanResponse = z.infer<typeof TravelPlanResponseSchema>
