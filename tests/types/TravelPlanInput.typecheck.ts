import type { TravelPlanInput } from '../../app/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanInput'

// description の own property を必須とし、値なしは明示 undefined とする。
const basicInformation = {
  destination: '直島',
  endDate: '2026-10-14',
  highlights: [],
  startDate: '2026-10-11',
  title: '秋の旅',
} as const

// @ts-expect-error 共通 Input は description の presence を要求する。
const absent: TravelPlanInput = basicInformation
const noValue: TravelPlanInput = { ...basicInformation, description: undefined }
const concrete: TravelPlanInput = { ...basicInformation, description: '  補足  ' }

// @ts-expect-error Transport null を Application Input へ持ち込まない。
const transportNull: TravelPlanInput = { ...basicInformation, description: null }

// @ts-expect-error 基本情報保存は title だけの Rename とは別の Operation。
const renameOnly: TravelPlanInput = { title: '旅' }

void [absent, noValue, concrete, transportNull, renameOnly]
