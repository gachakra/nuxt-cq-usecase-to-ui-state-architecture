import { z } from 'zod'

export const TravelPlanResponseSchema = z.object({
  destination: z.string().min(1),
  end_date: z.iso.date(),
  highlights: z.array(z.string().min(1)),
  id: z.string().min(1),
  start_date: z.iso.date(),
  status: z.enum(['draft', 'ready']),
  title: z.string().min(1).max(80),
}).strict()

export const RenameTravelPlanRequestSchema = z.object({
  plan_title: z.string().min(1).max(80),
}).strict()

export type TravelPlanResponse = z.infer<typeof TravelPlanResponseSchema>
export type RenameTravelPlanRequest = z.infer<typeof RenameTravelPlanRequestSchema>

