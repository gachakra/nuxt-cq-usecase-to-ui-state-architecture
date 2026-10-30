import { z } from 'zod'

import { TravelPlanCreateRequestSchema } from './TravelPlanCreateRequestSchema'

/**
 * 既存 Plan の全 Content / Visit 置換（PUT）の Server ingress contract。
 * 同一 Server boundary の Create と内容制約を共有し、description の presence だけを厳格化する。
 * safeExtend は日付順序の refinement と strict policy を維持する。Client Schema は参照しない。
 * description null / highlights [] / place_ids_to_visit [] は明示的な値。未知 field、ID / status は受け付けない。
 */
export const TravelPlanUpdateRequestSchema = TravelPlanCreateRequestSchema.safeExtend({
    description: z.string().nullable(),
})

/**
 * Server ingress で検証済みの全 Content / Visit 置換値。description は required nullable。
 */
export type TravelPlanUpdateRequest = z.infer<typeof TravelPlanUpdateRequestSchema>
