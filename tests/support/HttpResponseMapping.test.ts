import { describe, expect, it, vi } from 'vitest'

import { Errors } from '~/support/Error/Errors'
import { HttpResponseMapping } from '~/support/Http/HttpResponseMapping'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { TraceId } from '~/support/Tracing/TraceId'

/**
 * Mapping failure の assertion を正常終了で通過させない。
 */
function mappingFailure(operation: () => unknown): ApiResponseMappingError {
  try {
    operation()
  }
  catch (error) {
    if (error instanceof ApiResponseMappingError) {
      return error
    }
    throw error
  }
  throw new Error('Expected mapping failure.')
}

describe('HttpResponseMapping', () => {
  it('同期 Mapper を一度だけ実行し、元 data と mapped value の identity を保持する', () => {
    const data = Object.freeze({ id: 'a' })
    const mapped = Object.freeze({ title: '旅' })
    const mapper = vi.fn((_value: typeof data) => mapped)
    const result = HttpResponseMapping.apply({ data, meta: { traceId: TraceId.parse('trace-a') } }, mapper)

    expect(result).toBe(mapped)
    expect(mapper).toHaveBeenCalledExactlyOnceWith(data)
    expect(Object.hasOwn(result, 'meta')).toBe(false)
  })

  it.each([Object.freeze(new RangeError('private')), Object.freeze({ detail: 1 }), null, undefined, 'failure'])(
      'original thrown value %j を変更せず response trace を保持する',
      original => {
        for (const traceId of [TraceId.parse('trace-a'), undefined]) {
          const failure = mappingFailure(() => HttpResponseMapping.apply({ data: 'dto', meta: { traceId } }, () => {
            throw original
          }))
          expect(failure.cause).toBe(original)
          expect(failure.traceId).toBe(traceId)
          expect(Errors.extractTraceId(failure)).toBe(traceId)
        }
      },
  )

  it('Header 欠落と既存 cause fallback を区別する', () => {
    const original = Object.freeze(Object.assign(new Error('private'), { traceId: 'other-origin' }))
    for (const traceId of [undefined, TraceId.parse('response-origin')]) {
      const failure = mappingFailure(() => HttpResponseMapping.apply({ data: 'dto', meta: { traceId } }, () => {
        throw original
      }))
      expect(failure.cause).toBe(original)
      expect(failure.traceId).toBe(traceId)
      expect(Errors.extractTraceId(failure)).toBe(traceId ?? 'other-origin')
    }
  })
})
