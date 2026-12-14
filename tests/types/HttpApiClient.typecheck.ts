import { z } from 'zod'

import { HttpApiClient } from '~/support/Http/HttpApiClient'
import type { HttpApiTransportResponse } from '~/support/Http/HttpApiTransportResponse'
import type { WithMeta } from '~/support/Envelope/WithMeta'
import type { HttpResponseMeta } from '~/support/Http/HttpResponseMeta'
import { TraceId } from '~/support/Tracing/TraceId'

declare const client: HttpApiClient
declare const signal: AbortSignal

const traceId = TraceId.parse('type-test')
const response: HttpApiTransportResponse = { body: null, traceId }
void response

// @ts-expect-error Header がなくても traceId 自体は必須。
const missingTrace: HttpApiTransportResponse = { body: null }
void missingTrace

// @ts-expect-error Transport response の traceId は readonly。
response.traceId = undefined

// @ts-expect-error Body-only transport は契約を満たさない。
new HttpApiClient(async () => 'body')

const requestSchema = z.string().transform(value => ({ title: value }))
const responseSchema = z.string().transform(value => value.length)

const result: Promise<WithMeta<number, HttpResponseMeta>> = client.request('/plans', {
  body: 'title',
  requestSchema,
  responseSchema,
  signal,
})
void result

const unknownBody: Promise<WithMeta<unknown, HttpResponseMeta>> = client.request('/plans')
void unknownBody

// @ts-expect-error Schema 未指定の data を特定の DTO と推測しない。
const unsafe: Promise<WithMeta<number, HttpResponseMeta>> = client.request('/plans')
void unsafe

export async function verifyReadonlyResult() {
  const result = await client.request('/plans', { responseSchema })
  const count: number = result.data
  const trace: TraceId | undefined = result.meta.traceId
  // @ts-expect-error data は readonly。
  result.data = 3
  // @ts-expect-error meta は readonly。
  result.meta = { traceId: undefined }
  // @ts-expect-error traceId は readonly。
  result.meta.traceId = undefined
  // @ts-expect-error raw DTO は戻らない。
  const raw: number = result
  void [count, trace, raw]
}

// @ts-expect-error Request body は request schema.input に従う。
void client.request('/plans', { body: 1, requestSchema })

// @ts-expect-error signal に AbortController を直接渡さない。
void client.request('/plans', { signal: new AbortController() })
