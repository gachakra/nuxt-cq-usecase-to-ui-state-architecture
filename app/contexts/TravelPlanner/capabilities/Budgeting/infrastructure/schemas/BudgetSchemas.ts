import { z } from 'zod'
import { TravelPlanId } from '../../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanFindResponseSchema } from '../../../../kernel/TravelPlan/infrastructure/schemas/TravelPlanFindResponseSchema'
import { PlaceResponseSchema } from '../../../../kernel/Place/infrastructure/schemas/PlaceResponseSchema'
import { CostEstimateResponseSchema } from '../../../../kernel/CostEstimate/infrastructure/schemas/CostEstimateSchemas'
import { MoneySchema } from '../../../../shared/infrastructure/schemas/MoneySchema'

export const BudgetLimitRequestSchema = z.object({ limit: MoneySchema.nullable() }).strict()
export const BudgetSettingResponseSchema = z.object({
    plan_id: z.string().refine(TravelPlanId.isValid),
    limit: MoneySchema.nullable(),
})

/**
 * Budget Application read snapshot を復元する前の Client response validation。
 */
export const BudgetOverviewResponseSchema = z.object({
    plan: TravelPlanFindResponseSchema,
    setting: BudgetSettingResponseSchema,
    estimates: z.array(CostEstimateResponseSchema),
    estimated_total: MoneySchema,
    remaining: z.object({ value: z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER), currency: z.literal('JPY') }).nullable(),
    is_over_budget: z.boolean().nullable(),
    historical_places: z.array(PlaceResponseSchema),
})
