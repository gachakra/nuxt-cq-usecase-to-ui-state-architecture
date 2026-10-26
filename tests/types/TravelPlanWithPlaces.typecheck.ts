import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { TravelPlanFindOutput } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/outputs/TravelPlanFindOutput'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'

declare const base: TravelPlan
declare const enriched: TravelPlanWithPlaces
const compatible: TravelPlan = enriched
const output: TravelPlanFindOutput = enriched
const sameDomain: TravelPlanWithPlaces = output
TravelPlanContentForm.fromPlan(enriched)

// @ts-expect-error 基本 Plan は各 Visit の Place を保証しない。
const missingPlaces: TravelPlanWithPlaces = base
void [compatible, sameDomain, missingPlaces]
