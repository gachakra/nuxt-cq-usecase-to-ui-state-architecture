import { z } from 'zod'
import { MoneySchema } from './MoneySchema'
import { TravelPlanIdSchema } from './TravelPlanIdSchema'
import { TravelPlanFindResponseSchema } from './TravelPlanFindResponseSchema'
import { PlaceResponseSchema } from './PlaceResponseSchema'
import { CostEstimateResponseSchema } from './CostEstimateSchemas'

/**
 * limit:null は明示解除。省略を解除へ読み替えない。
 */
export const BudgetLimitRequestSchema = z.object({ limit: MoneySchema.nullable() }).strict()
export const BudgetSettingResponseSchema = z.object({ plan_id: TravelPlanIdSchema, limit: MoneySchema.nullable() })

/**
 * 同一 Server operation 内で構成された複合 read snapshot の egress。
 */
export const BudgetOverviewResponseSchema = z.object({
    plan:              TravelPlanFindResponseSchema,
    setting:           BudgetSettingResponseSchema,
    estimates:         z.array(CostEstimateResponseSchema),
    estimated_total:   MoneySchema,
    remaining:         z.object({ value: z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER), currency: z.literal('JPY') }).nullable(),
    is_over_budget:    z.boolean().nullable(),
    historical_places: z.array(PlaceResponseSchema),
})
