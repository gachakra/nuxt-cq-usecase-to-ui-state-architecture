import type { TravelPlanInput } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanInput'

// 全 Content 保存は省略 / 明示 undefined のどちらも説明なしとして受理する。
const basicInformation = {
    destination:     '直島',
    endDate:         '2026-10-14',
    highlights:      [],
    placeIdsToVisit: [],
    startDate:       '2026-10-11',
    title:           '秋の旅',
} as const

const absent: TravelPlanInput = basicInformation
const noValue: TravelPlanInput = { ...basicInformation, description: undefined }
const concrete: TravelPlanInput = { ...basicInformation, description: '  補足  ' }

// @ts-expect-error Transport null を Application Input へ持ち込まない。
const transportNull: TravelPlanInput = { ...basicInformation, description: null }

// @ts-expect-error 基本情報保存は title だけの Rename とは別の Operation。
const renameOnly: TravelPlanInput = { title: '旅' }

const { placeIdsToVisit, ...withoutPlaces } = basicInformation
// @ts-expect-error 一括保存は既存 Visit を含む全 Place ID を必須とする。
const missingPlaces: TravelPlanInput = withoutPlaces

void [absent, noValue, concrete, transportNull, renameOnly, missingPlaces, placeIdsToVisit]
