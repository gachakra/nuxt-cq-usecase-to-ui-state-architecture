import { CostEstimateId } from '../ids/CostEstimateId'
import { TravelPlanId } from '../../../TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '../../../TravelPlan/domain/ids/TravelPlanVisitId'
import { PlaceId } from '../../../Place/domain/ids/PlaceId'
import { Money } from '../../../../shared/domain/Money'
import { DomainInvariantError } from '../../../../shared/errors/DomainInvariantError'
import { Strings } from '~/support/String/Strings'

/**
 * Plan に必ず属する見積費用。実支出ではない。
 * visit は関連時点の snapshot で、Visit 削除や同 Place 再追加後も書き換えない。
 */
export interface CostEstimate {

  readonly id: CostEstimateId

  readonly planId: TravelPlanId

  readonly name: string

  readonly amount: Money

  readonly visit?: { readonly id: TravelPlanVisitId; readonly placeId: PlaceId }
}

/**
 * 見積の canonical value を検証・構築する。関連先の存在や所属の検証は Server が所有する。
 */
export const CostEstimate = {

    parseName(name: string): string {

      if (!Strings.hasTrimmedLengthBetween(name, 1, 120)) {

        throw new DomainInvariantError('invalid-cost-estimate-name', 'Cost estimate name must contain 1 to 120 characters.')
      }
      return name.trim()
    },

    create(values: CostEstimate): CostEstimate {
      return {
          id:     CostEstimateId.parse(values.id),
          planId: TravelPlanId.parse(values.planId),
          name:   CostEstimate.parseName(values.name),
          amount: Money.create(values.amount.amount, values.amount.currency),
          ...(values.visit === undefined
              ? {}
              : {
                  visit: {
                      id:      TravelPlanVisitId.parse(values.visit.id),
                      placeId: PlaceId.parse(values.visit.placeId),
                  },
              }),
      }
    },
} as const
