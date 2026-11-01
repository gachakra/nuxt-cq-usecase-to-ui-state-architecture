import type { z } from 'zod'
import { CostEstimate } from '../../domain/entities/CostEstimate'
import type { CostEstimateInput } from '../../domain/CostEstimateInput'
import type { CostEstimateChanges } from '../../domain/CostEstimateChanges'
import { CostEstimateId } from '../../domain/ids/CostEstimateId'
import { TravelPlanId } from '../../../TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '../../../TravelPlan/domain/ids/TravelPlanVisitId'
import { PlaceId } from '../../../Place/domain/ids/PlaceId'
import { Money } from '../../../../shared/domain/Money'
import type { CostEstimateResponseSchema } from '../schemas/CostEstimateSchemas'

/**
 * transport の snake_case / null と Domain の branded ID / optional value を変換する。
 */
export const CostEstimateMapper = {

    toDomain(response: z.infer<typeof CostEstimateResponseSchema>): CostEstimate {
      return CostEstimate.create({
          id:     CostEstimateId.parse(response.id),
          planId: TravelPlanId.parse(response.plan_id),
          name:   response.name,
          amount: Money.create(response.amount.value, response.amount.currency),
          ...(response.visit === null
              ? {}
              : {
                  visit: {
                      id:      TravelPlanVisitId.parse(response.visit.id),
                      placeId: PlaceId.parse(response.visit.place_id),
                  },
              }),
      })
    },

    toCreateRequest(input: CostEstimateInput) {
      return {
          name:     input.name,
          amount:   {
              value:    input.amount.amount,
              currency: input.amount.currency,
          },
          visit_id: input.visitId ?? null,
      }
    },
    toUpdateRequest(changes: CostEstimateChanges) {
      return {
          ...(Object.hasOwn(changes, 'name')
              ? { name: changes.name }
              : {}),
          ...(Object.hasOwn(changes, 'amount')
              ? {
                  amount: changes.amount === undefined
                      ? undefined
                      : {
                          value:    changes.amount.amount,
                          currency: changes.amount.currency,
                      },
              }
              : {}),
          ...(Object.hasOwn(changes, 'visitId')
              ? { visit_id: changes.visitId ?? null }
              : {}),
      }
    },
} as const
