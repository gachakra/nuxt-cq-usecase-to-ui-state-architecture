import { z } from 'zod'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

/**
 * 基本情報・全訪問予定保存の Transport contract。必須項目は省略せず、Collection 自体は non-nullable。
 * PUT の全 Content 置換では description も必須、null は explicit no value。文字列を一律 trim しない。
 * Mapper が undefined を null へ変換し、送信前の parse は HttpApiClient が実行する。
 */
export const TravelPlanUpdateRequestSchema = z.object({
    plan_title:         z.string()
        .min(1)
        .max(80),
    destination:        z.string().min(1),
    start_date:         z.iso.date(),
    end_date:           z.iso.date(),
    description:        z.string().nullable(),
    highlights:         z.array(z.string().min(1)),
    place_ids_to_visit: z.array(z.string().refine(PlaceId.isValid))
        .refine(ids => new Set(ids).size === ids.length, 'Duplicate places are not allowed.'),
})
    .strict()
    .refine(value => value.start_date <= value.end_date, {
        message: 'End date must not precede start date.',
        path:    ['end_date'],
    })

/**
 * 基本情報保存の JSON body。Application / Domain の入力型とは独立した Transport DTO。
 */
export type TravelPlanUpdateRequest = z.infer<typeof TravelPlanUpdateRequestSchema>
