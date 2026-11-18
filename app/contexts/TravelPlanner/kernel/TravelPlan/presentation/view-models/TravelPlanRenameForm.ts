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
     * 元 Form を変更せず、title を置き換えた新しい Form を返す。
     * title は編集中の raw string として受け取り、空文字も保持する。trim / validation は行わない。
     */
    copy(
        source: TravelPlanRenameForm,
        title: string,
    ): TravelPlanRenameForm {
      return {
          ...source,
          title,
      }
    },
} as const
