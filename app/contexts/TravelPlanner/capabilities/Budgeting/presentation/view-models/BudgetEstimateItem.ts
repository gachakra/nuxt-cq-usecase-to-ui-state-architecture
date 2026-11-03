import type { BudgetOverview } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/outputs/BudgetOverview'
import type { CostEstimate } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/entities/CostEstimate'
import type { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'

/**
 * 一覧用の表示 projection。Visit identity で現行関連を判定し、同じ Place の再登録と混同しない。
 * Place が解決できない場合は、場所そのものが削除されたとは断定しない。
 */
export interface BudgetEstimateItem {
  readonly id: CostEstimateId
  readonly name: string
  readonly amount: number
  readonly association: string
}

/**
 * Application snapshot から表示文言を導出する stateless な companion。取得 lifecycle は所有しない。
 */
export const BudgetEstimateItem = {

    fromEstimate(estimate: CostEstimate, overview: BudgetOverview): BudgetEstimateItem {
      let association = '旅行全体'

      if (estimate.visit !== undefined) {
        const currentVisit = overview.plan.visits
            .find(visit => visit.id === estimate.visit!.id)

        if (currentVisit !== undefined) {
          association = `${currentVisit.place.name}への訪問予定`
        }
        else {
          const place = overview.historicalPlaces.find(place => place.id === estimate.visit!.placeId)
          association = place === undefined
              ? '関連する訪問予定は削除済み（場所の情報を取得できません）'
              : `${place.name}（関連する訪問予定は削除済み）`
        }
      }

      return {
          id: estimate.id,
          name: estimate.name,
          amount: estimate.amount.amount,
          association
      }
    },
}
