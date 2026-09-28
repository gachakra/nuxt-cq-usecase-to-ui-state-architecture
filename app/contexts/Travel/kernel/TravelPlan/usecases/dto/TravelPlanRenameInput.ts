import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * TravelPlan rename operation が対象 plan と新しい title を受け取る Application input。
 *
 * Raw title の validation は UseCase boundary が行い、Repository には Domain value を渡す。
 */
export interface TravelPlanRenameInput {

  readonly planId: TravelPlanId

  readonly title: string
}
