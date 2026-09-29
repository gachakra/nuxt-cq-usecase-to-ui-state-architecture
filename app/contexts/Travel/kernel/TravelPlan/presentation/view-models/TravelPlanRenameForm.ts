import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRenameInput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanRenameInput'

/**
 * Rename UI で編集中の title を表す Presentation model。
 *
 * local な未保存 UI state であり、独立した identity / lifecycle を持つ persisted Domain draft
 * とは区別する。
 */
export interface TravelPlanRenameForm {
  readonly title: string
}

/**
 * TravelPlanRenameForm の標準的な生成・変換 operation。
 */
export const TravelPlanRenameForm = {
  /**
   * Query data を取得する前に使用する空の form を生成する。
   */
  new(): TravelPlanRenameForm {
    return {
      title: '',
    }
  },

  /**
   * 現在の TravelPlan read state から form を生成する。
   */
  fromTravelPlan(plan: TravelPlan): TravelPlanRenameForm {
    return {
      title: plan.title,
    }
  },

  /**
   * 現在の form から immutable な更新結果を生成する。
   */
  copy(
    source: TravelPlanRenameForm,
    patch: Partial<TravelPlanRenameForm>,
  ): TravelPlanRenameForm {
    return {
      ...source,
      ...patch,
    }
  },

  /**
   * submit 時に対象 plan の identity と form を Application input へ変換する。
   */
  toInput(
    form: TravelPlanRenameForm,
    planId: TravelPlanId,
  ): TravelPlanRenameInput {
    return {
      planId,
      title: form.title,
    }
  },
} as const
