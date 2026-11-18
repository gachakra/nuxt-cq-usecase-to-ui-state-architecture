import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { formatDestinationRegions } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/converters/formatDestinationRegions'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'

/**
 * 読み取り専用の詳細表示に必要な文字列と Collection。
 * 未取得時の空表現は UI-purpose な値であり、Domain Entity の ID / status を偽造しない。
 * Query の pending / error / freshness は保持せず、Page が Execution から別に導出する。
 */
export interface TravelPlanDetailOverview {

  readonly title: string

  readonly destination: string

  readonly startDateLabel: string

  readonly endDateLabel: string

  readonly statusLabel: string

  readonly description: string

  readonly descriptionPlaceholder: string

  readonly highlights: readonly string[]

  readonly highlightsPlaceholder: string
}

/**
 * Details にとって一意な純粋変換を所有する。取得済み日付は既存の YYYY-MM-DD 表示を維持する。
 * 毎回独立した Collection を返し、Query data / 他 Page / SSR request と mutable state を共有しない。
 */
export const TravelPlanDetailOverview = {
    /**
     * 未取得の UI 構造を成立させる空表現。未取得を「説明やハイライトなし」と確定表示しない。
     */
    new(): TravelPlanDetailOverview {
      return {
          title:                  '',
          destination:            '',
          startDateLabel:         '',
          endDateLabel:           '',
          statusLabel:            '',
          description:            '',
          descriptionPlaceholder: '',
          highlights:             [],
          highlightsPlaceholder:  '',
      }
    },

    /**
     * optional な Plan を表示表現へ適応する。取得・再取得や操作可否の判断は行わない。
     */
    from(plan: TravelPlan | undefined): TravelPlanDetailOverview {
      if (plan === undefined) {
        return TravelPlanDetailOverview.new()
      }

      return {
          title:                  plan.title,
          destination:            formatDestinationRegions(plan.destinationRegionIds),
          startDateLabel:         plan.startDate,
          endDateLabel:           plan.endDate,
          statusLabel:            plan.status === TravelPlanStatus.Ready ? '準備完了' : '下書き',
          description:            plan.description ?? '',
          descriptionPlaceholder: 'まだ説明はありません。',
          highlights:             [...plan.highlights],
          highlightsPlaceholder:  'ハイライトはまだありません。',
      }
    },
} as const
