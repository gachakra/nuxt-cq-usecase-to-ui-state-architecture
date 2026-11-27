import type { TravelPlan } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanChanges } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanChanges'
import type { TravelPlanRepository } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'

declare const content: TravelPlanContent
declare const plan: TravelPlan
declare const repository: TravelPlanRepository

// @ts-expect-error Content だけでは成立済み Plan の必須 ID と visits を満たさない。
const missingIdentity: TravelPlan = content

// @ts-expect-error 成立済み Plan は identity と visits が必須。
const missingVisits: TravelPlan = { ...content, id: plan.id }

// @ts-expect-error Domain Content は raw title を受理する Form / Application Input ではない。
const rawTitle: TravelPlanContent = { ...content, title: 'raw' }

// 全 Content 置換は optional description の Domain value をそのまま受理する。
repository.update(
    plan.id,
    content,
    []
)
repository.update(
    plan.id,
    plan,
    plan.visits.map(({ id, placeId }) => ({ id, placeId }))
)

// @ts-expect-error Changes に identity の書き換えは公開しない。
const changeIdentity: TravelPlanChanges = { id: plan.id }

const noDescription: TravelPlanChanges = { description: undefined }
const noReturnDate: TravelPlanChanges = { endDate: undefined }
// @ts-expect-error 予定期間の分類を Plan の編集対象として公開しない。
const changedStatus: TravelPlanChanges = { status: 'past' }
void [missingIdentity, missingVisits, rawTitle, changeIdentity, noDescription, noReturnDate, changedStatus]
