import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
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
 * TravelPlan の値構築を所有する。UUID 発行や Repository I/O は行わない。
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
} as const
