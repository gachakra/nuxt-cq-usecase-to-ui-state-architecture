import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'

/**
 * Domain merge に渡す変更値。HTTP PATCH / Application Input とは別契約で、ID は変更しない。
 * own property だけを浅く置換し、description の own undefined は値なしを意味する。
 * 必須 field の明示 undefined は TravelPlan.merge が runtime でも拒否する。
 */
export type TravelPlanChanges = Partial<TravelPlanContent & {
  readonly status: TravelPlanStatus
}>
