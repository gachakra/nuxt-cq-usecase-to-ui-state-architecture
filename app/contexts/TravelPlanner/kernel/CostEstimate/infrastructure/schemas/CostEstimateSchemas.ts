import { z } from 'zod'
import { CostEstimateId } from '../../domain/ids/CostEstimateId'
import { TravelPlanId } from '../../../TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '../../../TravelPlan/domain/ids/TravelPlanVisitId'
import { PlaceId } from '../../../Place/domain/ids/PlaceId'
import { MoneySchema } from '../../../../shared/infrastructure/schemas/MoneySchema'

const visitId = z.string().refine(TravelPlanVisitId.isValid, 'Invalid Visit ID.')
const name = z.string().trim().min(1).max(120)

/**
 * 新規見積の transport 値。関連は VisitId で指定し、Place snapshot を Client で確定しない。
 */
export const CostEstimateCreateRequestSchema = z.object({
    name,
    amount:   MoneySchema,
    visit_id: visitId.nullable().optional(),
}).strict()

/**
 * 許可 field のみを変更する PATCH。visit_id の省略は維持、null は明示解除を表す。
 */
export const CostEstimateUpdateRequestSchema = z.object({
    name:     name.optional(),
    amount:   MoneySchema.optional(),
    visit_id: visitId.nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'At least one change is required.')

/**
 * Server の歴史的 Visit / Place snapshot を nullable transport 値として検証する。
 */
export const CostEstimateResponseSchema = z.object({
    id:      z.string().refine(CostEstimateId.isValid),
    plan_id: z.string().refine(TravelPlanId.isValid),
    name,
    amount:  MoneySchema,
    visit:   z.object({ id: visitId, place_id: z.string().refine(PlaceId.isValid) }).strict().nullable(),
})
