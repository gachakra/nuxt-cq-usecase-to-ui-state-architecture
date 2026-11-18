import { createFetch, FetchError } from 'ofetch'
import { describe, expect, it, vi } from 'vitest'

import { Errors } from '~/support/Error/Errors'
import { Loggers } from '~/support/Logging/Loggers'
import { Objects } from '~/support/Object/Objects'
import { Strings } from '~/support/String/Strings'
import { TraceId } from '~/support/Tracing/TraceId'

describe('support utilities', () => {
  it('TraceId を boundary で正規化する', () => {
    expect(TraceId.parse(' trace-123 ')).toBe('trace-123')
    expect(TraceId.tryParse('   ')).toBeUndefined()
    expect(TraceId.tryParse(undefined)).toBeUndefined()
  })

  it('unknown value を trim 済みの非空文字列または undefined に正規化する', () => {
    expect(Strings.trimNonEmptyOrUndefined('  value  ')).toBe('value')
    expect(Strings.trimNonEmptyOrUndefined('   ')).toBeUndefined()
    expect(Strings.trimNonEmptyOrUndefined(123)).toBeUndefined()
  })

  it('native Error と transport error shape から message を抽出する', () => {
    expect(Errors.extractMessage(new Error('native failure'))).toBe('native failure')
    expect(Errors.extractMessage({
        data: { message: 'transport failure' },
    })).toBe('transport failure')
  })

  it('cause を辿り、循環する object graph でも停止する', () => {
    const root = new Error('root failure')
    const nested: Record<string, unknown> = { cause: root }
    const cyclic: Record<string, unknown> = { cause: nested }

    cyclic.data = cyclic
    Object.defineProperty(
        root,
        'cause',
        { value: cyclic }
    )

    expect(Errors.extractMessage(cyclic)).toBe('root failure')
    expect(Errors.extractTraceId(cyclic)).toBeUndefined()
  })

  it('ofetch の FetchError に入った H3 response data から traceId を復元する', async () => {
    const responseBody = {
        data:          {
            code:    'TRAVEL_PLAN_NOT_FOUND',
            message: 'The requested travel plan was not found.',
            traceId: 'trace-404',
        },
        statusCode:    404,
        statusMessage: 'Travel plan not found',
    }
    const fetch = createFetch({
        fetch: async () => new Response(JSON.stringify(responseBody), {
            headers:    { 'content-type': 'application/json' },
            status:     404,
            statusText: 'Not Found',
        }),
    })

    const failure = await fetch('/api/travel-plans/missing', { retry: 0 })
        .catch(error => error)

    expect(failure).toBeInstanceOf(FetchError)
    expect(failure.data).toEqual(responseBody)
    expect(Errors.extractTraceId(failure)).toBe('trace-404')
  })

  it('cause chain に含まれる native Error を一度ずつ返す', () => {
    const root = new Error('root')
    const middle = new Error('middle', { cause: root })
    const outer = new Error('outer', { cause: middle })

    expect(Errors.causeChain(outer)).toEqual([outer, middle, root])
  })

  it('Loggers.error で cause chain の全 stack を一つの entry に出力する', () => {
    const root = new Error('root')
    const outer = new Error('outer', { cause: root })
    const consoleError = vi.spyOn(console, 'error')
        .mockImplementation(() => undefined)

    root.stack = 'Error: root\n    at root.ts:1:1'
    outer.stack = 'Error: outer\n    at outer.ts:1:1'

    Loggers.error(outer)

    expect(consoleError).toHaveBeenCalledOnce()
    expect(consoleError).toHaveBeenCalledWith(
        'Operation failed\nruntime: server\n\n'
        + '[Error]\nouter\n    at outer.ts:1:1\n\n'
        + '[Error]\nroot\n    at root.ts:1:1',
    )

    consoleError.mockRestore()
  })

  it('plain object だけを Record として判定する', () => {
    expect(Objects.isRecord({ value: true })).toBe(true)
    expect(Objects.isRecord([])).toBe(false)
    expect(Objects.isRecord(null)).toBe(false)
  })
})
