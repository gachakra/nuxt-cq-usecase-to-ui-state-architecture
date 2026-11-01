import type { CostEstimate } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/entities/CostEstimate'
import type { CostEstimateChanges } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/CostEstimateChanges'
import type { CostEstimateInput } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/CostEstimateInput'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { Money } from '~/contexts/TravelPlanner/shared/domain/Money'

/**
 * 見積の未保存入力。空の金額や選択前の値を Domain / HTTP の値と区別する。
 * originalVisitId は歴史的関連を「変更しない」と「解除する」に分ける編集元情報。
 */
export interface CostEstimateForm {
  name: string
  amount: string
  visitId: string
  readonly originalVisitId?: TravelPlanVisitId
}

/**
 * 新規・編集入力の検証と Application 入力への変換。歴史的 Visit 関連の保持と解除を区別する。
 */
export const CostEstimateForm = {
    new(): CostEstimateForm {
      return { name: '', amount: '', visitId: '' }
    },

    fromEstimate(estimate: CostEstimate): CostEstimateForm {
      return {
          name:            estimate.name,
          amount:          String(estimate.amount.amount),
          visitId:         estimate.visit?.id ?? '',
          originalVisitId: estimate.visit?.id,
      }
    },

    isValid(form: CostEstimateForm): boolean {
      const name = form.name.trim()
      const amount = form.amount.trim()
      return name.length > 0 && name.length <= 120
          && /^\d+$/.test(amount)
          && Number.isSafeInteger(Number(amount))
          && (form.visitId === '' || TravelPlanVisitId.isValid(form.visitId))
    },

    toInput(form: CostEstimateForm, planId: TravelPlanId): CostEstimateInput {
      return {
          planId,
          name:    form.name.trim(),
          amount:  Money.create(Number(form.amount)),
          visitId: form.visitId ? TravelPlanVisitId.parse(form.visitId) : undefined,
      }
    },

    /**
     * 関連が変わらない場合は省略する。削除済み Visit の履歴を再指定せず保持できる。
     * 空へ変更した場合だけ own undefined を渡し、Application の明示解除を表す。
     */
    toChanges(form: CostEstimateForm): CostEstimateChanges {
      const changes: CostEstimateChanges = {
          name:   form.name.trim(),
          amount: Money.create(Number(form.amount)),
      }
      if ((form.originalVisitId ?? '') === form.visitId) {
        return changes
      }
      return {
          ...changes,
          visitId: form.visitId ? TravelPlanVisitId.parse(form.visitId) : undefined,
      }
    },
}
