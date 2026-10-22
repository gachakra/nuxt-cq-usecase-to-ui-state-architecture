import type { TravelPlanUpdateInput } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanUpdateInput'

// strict + exactOptionalPropertyTypes でも absence / present undefined / concrete value を許可する。
const basicInformation = {
  destination: '直島',
  endDate: '2026-10-14',
  highlights: [],
  startDate: '2026-10-11',
  title: '秋の旅',
} as const

const absent: TravelPlanUpdateInput = basicInformation
const noValue: TravelPlanUpdateInput = { ...basicInformation, description: undefined }
const concrete: TravelPlanUpdateInput = { ...basicInformation, description: '  補足  ' }

// @ts-expect-error Transport null を Application Input へ持ち込まない。
const transportNull: TravelPlanUpdateInput = { ...basicInformation, description: null }

// @ts-expect-error 基本情報保存は title だけの Rename とは別の Operation。
const renameOnly: TravelPlanUpdateInput = { title: '旅' }

void [absent, noValue, concrete, transportNull, renameOnly]
