import { z } from 'zod'

import { PlaceIdSchema } from './PlaceIdSchema'
import { DestinationRegionIdsSchema } from './DestinationRegionIdsSchema'

/**
 * 新規作成専用の Server ingress contract。PATCH の省略可能な基本情報は流用しない。
 * description は省略なら absence、null は明示的な値なし。空 highlights は許可する。
 * id / status を含む余分な field は拒否し、ID 発行前に日付順序まで検証する。
 */
export const TravelPlanCreateRequestSchema = z.object({
    plan_title:             z.string()
        .trim()
        .min(1)
        .max(80),
    destination_region_ids: DestinationRegionIdsSchema,
    start_date:             z.iso.date(),
    end_date:               z.iso.date(),
    description:            z.string()
        .nullable()
        .optional(),
    highlights:             z.array(z.string().min(1)),
    place_ids_to_visit:     z.array(PlaceIdSchema)
        .refine(ids => new Set(ids).size === ids.length, 'Duplicate places are not allowed.'),
})
    .strict()
    .refine(value => value.start_date <= value.end_date, {
        message: 'End date must not precede start date.',
        path:    ['end_date'],
    })

/**
 * 作成の検証済み JSON 入力。生成 ID と初期 status は Server が付与する。
 */
export type TravelPlanCreateRequest = z.infer<typeof TravelPlanCreateRequestSchema>
