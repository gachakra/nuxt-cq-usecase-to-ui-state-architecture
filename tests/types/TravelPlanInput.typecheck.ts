import type { TravelPlanInput } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanInput'

// 全 Content 保存は省略 / 明示 undefined のどちらも説明なしとして受理する。
const basicInformation = {
  destinationRegionIds: ['shikoku'],
  endDate:         '2026-10-14',
  highlights:      [],
  placeIdsToVisit: [],
  startDate:       '2026-10-11',
  title:           '秋の旅',
} as const

const absent: TravelPlanInput = basicInformation
const noValue: TravelPlanInput = { ...basicInformation, description: undefined }
const concrete: TravelPlanInput = { ...basicInformation, description: '  補足  ' }
const unknownReturnDate: TravelPlanInput = { ...basicInformation, endDate: undefined }

const { endDate, ...withoutReturnDate } = basicInformation
// @ts-expect-error 帰着日未定でも、全 Content の項目として endDate は必須。
const missingReturnDate: TravelPlanInput = withoutReturnDate
// @ts-expect-error Transport null は endDate の内部表現にも使わない。
const nullReturnDate: TravelPlanInput = { ...basicInformation, endDate: null }

// @ts-expect-error Transport null を Application Input へ持ち込まない。
const transportNull: TravelPlanInput = { ...basicInformation, description: null }

// @ts-expect-error 基本情報保存は title だけの Rename とは別の Operation。
const renameOnly: TravelPlanInput = { title: '旅' }

const { placeIdsToVisit, ...withoutPlaces } = basicInformation
// @ts-expect-error 一括保存は既存 Visit を含む全 Place ID を必須とする。
const missingPlaces: TravelPlanInput = withoutPlaces

void [absent, noValue, concrete, unknownReturnDate, missingReturnDate, nullReturnDate, endDate, transportNull, renameOnly, missingPlaces, placeIdsToVisit]


import type { TravelPlanUpdateInput } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanUpdateInput'
import type { TravelPlanVisitId } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import type { PlaceId } from '../../app/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

declare const visitId: TravelPlanVisitId
declare const placeId: PlaceId
const replacement: TravelPlanUpdateInput = { ...withoutPlaces, visits: [{ id: visitId, placeId }, { placeId }] }
// @ts-expect-error Place ID配列では既存Visitのidentityを指定できない。
const oldReplacement: TravelPlanUpdateInput = basicInformation
// @ts-expect-error VisitとPlaceのidentityは同じ文字列表現でも区別する。
const wrongVisit: TravelPlanVisitId = placeId
void [replacement, oldReplacement, wrongVisit]

// @ts-expect-error Spot の PlaceId は行き先 Region へ指定できない。
const spotDestination: TravelPlanInput = { ...basicInformation, destinationRegionIds: [placeId] }
// @ts-expect-error Region ID は訪問予定の Spot に指定できない。
const regionVisit: TravelPlanUpdateInput = { ...withoutPlaces, visits: [{ placeId: 'kansai' }] }
void [spotDestination, regionVisit]
