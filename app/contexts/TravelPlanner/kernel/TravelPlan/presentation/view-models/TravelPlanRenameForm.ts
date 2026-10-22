import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'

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
  fromPlan(plan: TravelPlan): TravelPlanRenameForm {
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
} as const
