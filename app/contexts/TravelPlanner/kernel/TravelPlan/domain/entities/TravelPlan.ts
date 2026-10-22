import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanNewInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanNewInput'
import type { TravelPlanPatch } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanPatch'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * Context 内で共有する旅行プランの canonical representation。
 *
 * description の absence と present + undefined を区別する。Transport の null は
 * Mapper が undefined へ変換し、この Domain value へ持ち込まない。
 */
export interface TravelPlan {

  readonly description?: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly id: TravelPlanId

  readonly startDate: string

  readonly status: TravelPlanStatus

  readonly title: TravelPlanTitle
}

/**
 * Domain-owned construction and immutable-copy operations for TravelPlan.
 */
export const TravelPlan = {

  /**
   * Creates a TravelPlan from values already validated at their boundaries.
   */
  new(input: TravelPlanNewInput): TravelPlan {
    return {
      ...input,
      highlights: [...input.highlights],
    }
  },

  /**
   * Derives a modified TravelPlan without mutating the source object.
   */
  copy(source: TravelPlan, patch: TravelPlanPatch): TravelPlan {
    return TravelPlan.new({
      ...source,
      ...patch,
    })
  },
} as const
