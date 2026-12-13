import { describe, expect, it } from 'vitest'

import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanCreateUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanCreateUseCaseError'
import { TravelPlanRenameUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import { TravelPlanUpdateUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUpdateUseCaseError'
import { UiError } from '~/framework/error/UiError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { TraceId } from '~/support/Tracing/TraceId'

describe.each([
  {
    operation:          'Create',
    ErrorType:          TravelPlanCreateUseCaseError,
    unexpectedMessage:  '旅行プランの作成に失敗しました。',
    unavailableMessage: '現在、旅行プランを作成できません。少し時間をおいてお試しください。',
  },
  {
    operation:          'Update',
    ErrorType:          TravelPlanUpdateUseCaseError,
    unexpectedMessage:  '旅行プランの保存に失敗しました。',
    unavailableMessage: '現在、プランを保存できません。少し時間をおいてお試しください。',
  },
  {
    operation:          'Rename',
    ErrorType:          TravelPlanRenameUseCaseError,
    unexpectedMessage:  'プラン名の保存に失敗しました。',
    unavailableMessage: '現在、プランを保存できません。少し時間をおいてお試しください。',
  },
])('$operation の Application Error', ({ ErrorType, unexpectedMessage, unavailableMessage }) => {
  it('不正 Response は Unexpected とし、原因と trace を保持して安全な操作別文言を公開する', () => {
    const original = new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidTitleLength)
    const mappingError = new ApiResponseMappingError(original, TraceId.parse('trace-response'))
    const repositoryError = TravelPlanRepositoryError.from(mappingError)
    const failure = ErrorType.from(repositoryError)

    expect(failure).toBeInstanceOf(ErrorType)
    expect(failure.code).toBe('UNEXPECTED')
    expect(failure.cause).toBe(repositoryError)
    expect(repositoryError.cause).toBe(mappingError)
    expect(mappingError.cause).toBe(original)
    expect(failure.traceId).toBe('trace-response')
    expect(UiError.from(failure)).toMatchObject({
      code:        'UNEXPECTED',
      traceId:     'trace-response',
      userMessage: unexpectedMessage,
    })
  })

  it('直接の title validation failure は共通の分類・文言と元の trace を保持する', () => {
    const original = Object.assign(new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidTitleLength), { traceId: 'trace-title' })
    const failure = ErrorType.from(original)

    expect(failure).toBeInstanceOf(ErrorType)
    expect(failure.cause).toBe(original)
    expect(UiError.from(failure)).toMatchObject({
      code:        'INVALID_TITLE',
      traceId:     'trace-title',
      userMessage: 'プラン名は1〜80文字で入力してください。',
    })
  })

  it('無関係な RangeError を title 入力不備へ変換しない', () => {
    const original = new RangeError('private programming failure')
    const failure = ErrorType.from(original)
    expect(failure.cause).toBe(original)
    expect(failure.code).toBe('UNEXPECTED')
  })

  it('サービス停止は共通 code と操作に応じた文言に変換する', () => {
    const original = Object.assign(new Error('private upstream detail'), { traceId: 'trace-unavailable' })
    const transportError = new HttpApiError(original, 503)
    const repositoryError = TravelPlanRepositoryError.from(transportError)
    const failure = ErrorType.from(repositoryError)

    expect(failure.cause).toBe(repositoryError)
    expect(repositoryError.cause).toBe(transportError)
    expect(UiError.from(failure)).toMatchObject({
      code:        'TRAVEL_PLAN_UNAVAILABLE',
      traceId:     'trace-unavailable',
      userMessage: unavailableMessage,
    })
  })
})

describe.each([
  { operation: 'Update', ErrorType: TravelPlanUpdateUseCaseError },
  { operation: 'Rename', ErrorType: TravelPlanRenameUseCaseError },
])('$operation が共有する対象・競合 Error', ({ ErrorType }) => {
  it.each([
    { status: 404, code: 'TRAVEL_PLAN_NOT_FOUND', userMessage: '対象の旅行プランが見つかりません。' },
    {
      status:      409,
      code:        'CONFLICT',
      userMessage: '他の操作によってプランが更新されています。最新の状態を読み直してください。'
    },
  ])('HTTP $status を Application の意味へ変換する', ({ status, code, userMessage }) => {
    const original = Object.assign(new Error('private HTTP detail'), { traceId: 'trace-write' })
    const repositoryError = TravelPlanRepositoryError.from(new HttpApiError(original, status))
    const failure = ErrorType.from(repositoryError)

    expect(failure).toBeInstanceOf(ErrorType)
    expect(failure.cause).toBe(repositoryError)
    expect(UiError.from(failure)).toMatchObject({ code, userMessage, traceId: 'trace-write' })
  })
})
