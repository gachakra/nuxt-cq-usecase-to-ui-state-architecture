import { z } from 'zod'

/**
 * Server ingress / egress で用いる ID contract。Client Domain から独立して検証する。
 * version / variant に加え、小文字のみ・正規化なしというアプリの受理方針を適用する。
 */
export const TravelPlanVisitIdSchema = z.uuidv7()
    .length(36)
    .refine(
        value => value === value.toLowerCase(),
        'Visit ID must be lowercase.',
    )
