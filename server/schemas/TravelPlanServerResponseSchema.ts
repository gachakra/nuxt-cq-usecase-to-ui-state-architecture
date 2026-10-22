import { z } from 'zod'

import { StoredTravelPlanStatus } from '../utils/StoredTravelPlanStatus'
import { TravelPlanIdServerSchema } from './TravelPlanIdServerSchema'

/**
 * TravelPlan API の Server egress contract。Client Context の schema は参照しない。
 * description の presence を保持し、Store の値を JSON response として検証する。
 */
export const TravelPlanServerResponseSchema = z.object({
  id: TravelPlanIdServerSchema,
  title: z.string().min(1).max(80),
  destination: z.string().min(1),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  description: z.string().nullable().optional(),
  highlights: z.array(z.string().min(1)),
  status: z.enum([StoredTravelPlanStatus.Draft, StoredTravelPlanStatus.Ready]),
}).strict()
