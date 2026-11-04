import { createError } from 'h3'
import { describe, expect, it } from 'vitest'

import { AppError } from '~/framework/error/AppError'
import { UiError } from '~/framework/error/UiError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { TraceId } from '~/support/Tracing/TraceId'

class ConcreteAppError extends AppError {

  public readonly code = 'CONCRETE_APP_ERROR'

  public constructor(cause: unknown, traceId: TraceId) {
    super({
        cause,
        message: 'internal application failure',
        traceId,
    })
  }
}

class ConcreteUseCaseError extends UseCaseError<'USE_CASE_FAILED'> {

  public constructor(cause: unknown, traceId: TraceId) {
    super({
        cause,
        code:        'USE_CASE_FAILED',
        message:     'internal use case failure',
        metadata:    { diagnostic: 'internal-only' },
        traceId,
        userMessage: '処理に失敗しました。',
    })
  }
}

const traceId = TraceId.parse('trace-error-architecture')

describe('Error architecture', () => {
  it('concrete AppError が native Error semantics と共通metadataを保持する', () => {
    const cause = new Error('root failure')
    const error = new ConcreteAppError(cause, traceId)

    expect(error).toBeInstanceOf(Error)
    expect(error).toBeInstanceOf(AppError)
    expect(error.name).toBe('ConcreteAppError')
    expect(error.message).toBe('internal application failure')
    expect(error.cause).toBe(cause)
    expect(error.code).toBe('CONCRETE_APP_ERROR')
    expect(error.traceId).toBe(traceId)
  })

  it('UseCaseErrorだけがbrowser-safe Application metadataをpayloadへ公開する', () => {
    const error = new ConcreteUseCaseError(new Error('root failure'), traceId)
    const payload = UseCaseErrorPayload.from(error)

    expect(error).toBeInstanceOf(AppError)
    expect(payload).toEqual({
        code:        'USE_CASE_FAILED',
        traceId,
        type:        'use-case-error',
        userMessage: '処理に失敗しました。',
    })
    expect(Object
        .keys(payload)
        .sort()).toEqual([
      'code',
      'traceId',
      'type',
      'userMessage',
    ])
  })

  it('UiError.fromがdirect UseCaseErrorをAppErrorへ安全に変換する', () => {
    const failure = new ConcreteUseCaseError(new Error('root failure'), traceId)
    const error = UiError.from(failure)

    expect(error).toBeInstanceOf(Error)
    expect(error).toBeInstanceOf(AppError)
    expect(error).toBeInstanceOf(UiError)
    expect(error.message).toBe('処理に失敗しました。')
    expect(error.userMessage).toBe('処理に失敗しました。')
    expect(error.cause).toBe(failure)
    expect(error.code).toBe('USE_CASE_FAILED')
    expect(error.traceId).toBe(traceId)
  })

  it('UiError.fromがhydration後のvalidated payloadを復元する', () => {
    const failure = new ConcreteUseCaseError(new Error('root failure'), traceId)
    const normalizedError = createError({
        data:    JSON.parse(JSON.stringify(UseCaseErrorPayload.from(failure))),
        message: 'QueryUseCase execution failed.',
    })
    const error = UiError.from(normalizedError)

    expect(error).toBeInstanceOf(AppError)
    expect(error.message).toBe('処理に失敗しました。')
    expect(error.userMessage).toBe('処理に失敗しました。')
    expect(error.cause).toBe(normalizedError)
    expect(error.code).toBe('USE_CASE_FAILED')
    expect(error.traceId).toBe(traceId)
  })

  it('UiError.fromがunknown Errorのinternal messageを公開しない', () => {
    const failure = new Error('sensitive technical detail')
    const error = UiError.from(failure)

    expect(error).toBeInstanceOf(AppError)
    expect(error.message).toBe('予期しないエラーが発生しました。')
    expect(error.userMessage).toBe('予期しないエラーが発生しました。')
    expect(error.cause).toBe(failure)
    expect(error.code).toBeUndefined()
    expect(error.traceId).toBeUndefined()
  })
})
