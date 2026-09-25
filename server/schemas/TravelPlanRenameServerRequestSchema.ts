import { z } from 'zod'

/**
 * Server-side runtime contract for incoming TravelPlan rename requests.
 */
export const TravelPlanRenameServerRequestSchema = z.object({
  plan_title: z.string().trim().min(1).max(80),
}).strict()
