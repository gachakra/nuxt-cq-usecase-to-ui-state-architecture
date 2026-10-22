import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanChanges } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanChanges'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * TravelPlanner Context で共有する、成立済み旅行プランの canonical representation。
 * Content と必須の identity / status を持つ。HTTP DTO / Form とは別の意味を所有する。
 */
export type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
  readonly status: TravelPlanStatus
}

/**
 * TravelPlan の値構築と非破壊の変更を所有する。UUID 発行や Repository I/O は行わない。
 */
export const TravelPlan = {

  /**
   * Boundary で検証済みの値から新しい Domain object を構築する。
   * highlights を defensive copy し、description の own-property presence は保持する。
   * Server Create や全 Content の runtime validation を意味しない。
   */
  create(values: TravelPlan): TravelPlan {
    return { ...values, highlights: [...values.highlights] }
  },

  /**
   * supplied own-properties だけを浅く置換し、常に独立した Plan / highlights を返す。
   * description の省略は維持、own undefined は明示的な値なし。配列は全体置換する。
   * whitelist 外の runtime field（id を含む）は無視し、必須 field の own undefined は
   * TypeError で拒否する。source / changes は変更しない。汎用 deep merge ではない。
   */
  merge(source: TravelPlan, changes: TravelPlanChanges): TravelPlan {

    const merged = { ...source }
    for (const key of ['title', 'destination', 'startDate', 'endDate', 'description', 'highlights', 'status'] as const) {
      if (!Object.hasOwn(changes, key)) {
        continue
      }
      const value = changes[key]
      if (key !== 'description' && value === undefined) {
        throw new TypeError(`TravelPlan.merge requires a defined ${key}.`)
      }
      Object.assign(merged, { [key]: value })
    }

    return TravelPlan.create(merged)
  },
} as const
