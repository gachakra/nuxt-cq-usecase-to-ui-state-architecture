import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'

/**
 * 旅行プランの6つの Content field を定義する Domain の canonical representation。
 * ID / status / HTTP / Form lifecycle を含まず、title は Domain value を使用する。
 * description の absence と own undefined を保持し、transport の null は持ち込まない。
 * 型の共有は全 field の runtime validation を保証するものではない。
 */
export interface TravelPlanContent {

  readonly title: TravelPlanTitle

  readonly destination: string

  readonly startDate: string

  readonly endDate: string

  readonly description?: string | undefined

  readonly highlights: readonly string[]
}
