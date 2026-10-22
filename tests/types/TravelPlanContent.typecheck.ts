import type { TravelPlan } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanChanges } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanChanges'
import type { TravelPlanContentReplacement } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanContentReplacement'

declare const content: TravelPlanContent
declare const plan: TravelPlan

// @ts-expect-error Content だけでは成立済み Plan の必須 ID / status を満たさない。
const missingIdentity: TravelPlan = content

// @ts-expect-error Domain Content は raw title を受理する Form / Application Input ではない。
const rawTitle: TravelPlanContent = { ...content, title: 'raw' }

// @ts-expect-error 全 Content 置換には optional description の任意の Plan をそのまま渡さない。
const missingPresence: TravelPlanContentReplacement = plan

const replacement: TravelPlanContentReplacement = { ...plan, description: plan.description }

// @ts-expect-error Changes に identity の書き換えは公開しない。
const changeIdentity: TravelPlanChanges = { id: plan.id }

const clearDescription: TravelPlanChanges = { description: undefined }
void [missingIdentity, rawTitle, missingPresence, replacement, changeIdentity, clearDescription]
