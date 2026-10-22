import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'

/**
 * 既存 Plan の全 Content を置換する Repository operation の入力。
 * optional description を持つ任意の Domain Content と区別し、値なしも own property で指定する。
 * HTTP Mapper は presence を検証してから undefined を JSON null へ写す。
 */
export type TravelPlanContentReplacement = TravelPlanContent & {
  readonly description: string | undefined
}
