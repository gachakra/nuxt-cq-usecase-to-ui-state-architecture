import { describe, expect, it } from 'vitest'

import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { TravelPlanListUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanListUseCaseError'
import { UiError } from '~/framework/error/UiError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { TraceId } from '~/support/Tracing/TraceId'

describe.each([
  {
    operation:          'Find',
    ErrorType:          TravelPlanFindUseCaseError,
    unexpectedMessage:  '旅行プランの読み込みに失敗しました。',
    unavailableMessage: '現在、旅行プランを読み込めません。少し時間をおいてお試しください。',
  },
  {
    operation:          'List',
    ErrorType:          TravelPlanListUseCaseError,
    unexpectedMessage:  '旅行プランの一覧取得に失敗しました。',
    unavailableMessage: '現在、一覧を読み込めません。少し時間をおいてお試しください。',
  },
])('$operation の Application Error', ({ ErrorType, unexpectedMessage, unavailableMessage }) => {
  it('不正 Response の分類と cause / trace を保持し、JSON を介して安全な情報だけを UI へ渡す', () => {
    const original = new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidTitleLength)
    const mappingError = new ApiResponseMappingError(original, TraceId.parse('trace-read'))
    const repositoryError = TravelPlanRepositoryError.from(mappingError)
    const failure = ErrorType.from(repositoryError)
    const serialized = JSON.stringify({ data: UseCaseErrorPayload.from(failure) })

    expect(failure).toBeInstanceOf(ErrorType)
    expect(failure.cause).toBe(repositoryError)
    expect(repositoryError.cause).toBe(mappingError)
    expect(mappingError.cause).toBe(original)
    expect(serialized).not.toContain(original.message)
    expect(serialized).not.toContain(mappingError.message)
    expect(UiError.from(JSON.parse(serialized))).toMatchObject({
      code:        'INVALID_TRAVEL_PLAN_DATA',
      traceId:     'trace-read',
      userMessage: '旅行プランのデータを正しく読み込めませんでした。',
    })
  })

  it('サービス停止は共通 code と取得操作に応じた文言に変換する', () => {
    const original = Object.assign(new Error('private upstream detail'), { traceId: 'trace-unavailable' })
    const repositoryError = TravelPlanRepositoryError.from(new HttpApiError(original, 503))
    const failure = ErrorType.from(repositoryError)

    expect(failure.cause).toBe(repositoryError)
    expect(UiError.from(failure)).toMatchObject({
      code:        'TRAVEL_PLAN_UNAVAILABLE',
      traceId:     'trace-unavailable',
      userMessage: unavailableMessage,
    })
  })

  it('予期しない失敗は内部文言を公開せず、取得操作に応じた文言と trace を保持する', () => {
    const original = Object.assign(new Error('private failure detail'), { traceId: 'trace-unexpected' })
    const failure = ErrorType.from(original)

    expect(failure.cause).toBe(original)
    expect(UiError.from(failure)).toMatchObject({
      code:        'UNEXPECTED',
      traceId:     'trace-unexpected',
      userMessage: unexpectedMessage,
    })
  })
})

it('Find は対象なしの共通定義を参照し、原因と trace を保持する', () => {
  const original = Object.assign(new Error('private missing plan'), { traceId: 'trace-missing' })
  const repositoryError = TravelPlanRepositoryError.from(new HttpApiError(original, 404))
  const failure = TravelPlanFindUseCaseError.from(repositoryError)

  expect(failure.cause).toBe(repositoryError)
  expect(UiError.from(failure)).toMatchObject({
    code:        'TRAVEL_PLAN_NOT_FOUND',
    traceId:     'trace-missing',
    userMessage: '対象の旅行プランが見つかりません。',
  })
})
