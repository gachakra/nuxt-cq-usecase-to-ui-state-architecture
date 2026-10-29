import { z } from 'zod'

/**
 * Runtime contract for the snake_case rename payload sent to the API.
 */
export const TravelPlanRenameRequestSchema = z.object({
    plan_title: z.string()
        .min(1)
        .max(80),
})
    .strict()

/**
 * Validated rename transport payload inferred from its schema.
 */
export type TravelPlanRenameRequest = z.infer<typeof TravelPlanRenameRequestSchema>
