import { z } from 'zod'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { TravelPlanVisitId } from '../../domain/ids/TravelPlanVisitId'
import { DestinationRegionIdsSchema } from './DestinationRegionIdsSchema'

/**
 * 全体 PUT の独立 Transport contract。既存 Visit ID は明示し、新規 ID は Server が発行する。
 * Create の Place 配列と混同せず、description null と visits [] は明示的な全体置換値。
 */
export const TravelPlanUpdateRequestSchema = z.object({
    plan_title:             z.string().min(1).max(80),
    destination_region_ids: DestinationRegionIdsSchema,
    start_date:             z.iso.date(),
    end_date:               z.iso.date(),
    description:            z.string().nullable(),
    highlights:             z.array(z.string().min(1)),
    visits:                 z.array(z.object({
        id:       z.string().refine(TravelPlanVisitId.isValid).optional(),
        place_id: z.string().refine(PlaceId.isValid),
    }).strict())
        .refine(visits => new Set(visits.map(visit => visit.place_id)).size === visits.length, 'Duplicate places are not allowed.')
        .refine(visits => {
          const ids = visits.flatMap(visit => visit.id === undefined ? [] : [visit.id])
          return new Set(ids).size === ids.length
        }, 'Duplicate visit IDs are not allowed.'),
})
    .strict()
    .refine(value => value.start_date <= value.end_date, {
        message: 'End date must not precede start date.',
        path:    ['end_date'],
    })

/**
 * 全 Content / Visit 置換の検証済み JSON body。Domain / Application Input と独立した DTO。
 */
export type TravelPlanUpdateRequest = z.infer<typeof TravelPlanUpdateRequestSchema>
