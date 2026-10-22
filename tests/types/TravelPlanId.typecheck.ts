import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'

const id: TravelPlanId = TravelPlanId.parse(TravelPlanDemoIds.Naoshima)
const text: string = id
void text

// @ts-expect-error runtime 検証なしの string は ID として扱わない。
const unvalidated: TravelPlanId = TravelPlanDemoIds.Naoshima
void unvalidated
