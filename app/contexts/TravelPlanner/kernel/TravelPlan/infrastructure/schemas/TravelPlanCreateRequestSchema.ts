import { z } from 'zod'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { DestinationRegionIdsSchema } from './DestinationRegionIdsSchema'

/**
 * 新規作成専用の Client transport contract。id / status を受け付けず基本情報と全 Place ID を必須にする。
 * description の省略 / null / 具体値、空 highlights はそのまま保ち、日付順序も検証する。
 */
export const TravelPlanCreateRequestSchema = z.object({
    plan_title:             z.string()
        .min(1)
        .max(80),
    destination_region_ids: DestinationRegionIdsSchema,
    start_date:             z.iso.date(),
    end_date:               z.iso.date(),
    description:            z.string()
        .nullable()
        .optional(),
    highlights:             z.array(z.string().min(1)),
    place_ids_to_visit:     z.array(
        z.string().refine(PlaceId.isValid))
        .refine(ids => new Set(ids).size === ids.length, 'Duplicate places are not allowed.'),
})
    .strict()
    .refine(value => value.start_date <= value.end_date, {
        message: 'End date must not precede start date.',
        path:    ['end_date'],
    })

/**
 * Create の JSON DTO。未保存 Form や Domain value を HTTP body として流用しない。
 */
export type TravelPlanCreateRequest = z.infer<typeof TravelPlanCreateRequestSchema>
