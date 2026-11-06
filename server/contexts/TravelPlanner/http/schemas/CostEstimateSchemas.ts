import { z } from 'zod'
import { MoneySchema } from './MoneySchema'
import { TravelPlanIdSchema } from './TravelPlanIdSchema'
import { PlaceIdSchema } from './PlaceIdSchema'

const uuid = z.uuidv7().refine(value => value === value.toLowerCase(), 'ID must be lowercase.')
const name = z.string().trim().min(1).max(120)

/**
 * 新規関連の指定は Visit ID のみ。所属・Place snapshot の確定は Store が所有する。
 */
export const CostEstimateCreateRequestSchema = z.object({
    name,
    amount:   MoneySchema,
    visit_id: uuid.nullable().optional(),
}).strict()

/**
 * 省略を維持し、visit_id:null だけを解除として扱う PATCH。
 */
export const CostEstimateUpdateRequestSchema = z.object({
    name:     name.optional(),
    amount:   MoneySchema.optional(),
    visit_id: uuid.nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'At least one change is required.')

export const CostEstimateResponseSchema = z.object({
    id:      uuid,
    plan_id: TravelPlanIdSchema,
    name,
    amount:  MoneySchema,
    visit:   z.object({ id: uuid, place_id: PlaceIdSchema }).strict().nullable(),
})

export type CostEstimateCreateRequest = z.infer<typeof CostEstimateCreateRequestSchema>
export type CostEstimateUpdateRequest = z.infer<typeof CostEstimateUpdateRequestSchema>
export type CostEstimateResponse = z.infer<typeof CostEstimateResponseSchema>
