import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import type { PlaceId } from '../../app/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { TravelPlanId } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanVisit } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'
import type { TravelPlanVisitRepository } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanVisitRepository'

declare const placeId: PlaceId
declare const planId: TravelPlanId
declare const repository: TravelPlanVisitRepository

// 同じ UUID 形式でも concept の Brand は相互代入できない。
// @ts-expect-error TravelPlanId は PlaceId ではない。
const wrongPlace: PlaceId = planId
// @ts-expect-error PlaceId は TravelPlanId ではない。
const wrongPlan: TravelPlanId = placeId
// @ts-expect-error 外部 Provider / 未検証文字列は直接 PlaceId にできない。
const unparsed: PlaceId = 'provider-id'

const relation: TravelPlanVisit = { id: TravelPlanVisitId.parse(placeId), travelPlanId: planId, placeId }
repository.add(planId, placeId)
repository.remove(planId, relation.id)
// @ts-expect-error Place は特定の Visit ではない。
repository.remove(planId, placeId)
// @ts-expect-error remove の ID も concept を交換できない。
repository.remove(placeId, planId)
// @ts-expect-error 同じ文字列型でも引数の concept を交換できない。
repository.add(placeId, planId)
void [wrongPlace, wrongPlan, unparsed, relation]
