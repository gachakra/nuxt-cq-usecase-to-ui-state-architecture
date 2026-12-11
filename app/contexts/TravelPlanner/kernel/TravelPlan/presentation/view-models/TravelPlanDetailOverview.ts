import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { formatDestinationRegions } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/converters/formatDestinationRegions'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanStatus'
import { formatTravelPlanTemporalStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/converters/formatTravelPlanTemporalStatus'

/**
 * 読み取り専用の詳細表示に必要な文字列と Collection。
 * 未取得時の空表現と、取得済みで帰着日が未定の場合を区別する。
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
   * Plan を表示表現にし、Page が渡す暦日を基準に予定期間のラベルを作る。
   * 取得・再取得や操作可否の判断は行わない。
   */
  from(plan: TravelPlan | undefined, today: string): TravelPlanDetailOverview {

    if (plan === undefined) {
      return TravelPlanDetailOverview.new()
    }

    return {
      title:                  plan.title,
      destination:            formatDestinationRegions(plan.destinationRegionIds),
      startDateLabel:         plan.startDate,
      endDateLabel:           plan.endDate ?? '未定',
      statusLabel:            formatTravelPlanTemporalStatus(TravelPlanStatus.Temporal.from(plan, today)),
      description:            plan.description ?? '',
      descriptionPlaceholder: 'まだ説明はありません。',
      highlights:             [...plan.highlights],
      highlightsPlaceholder:  'ハイライトはまだありません。',
    }
  },
} as const
