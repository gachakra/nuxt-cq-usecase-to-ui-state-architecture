import { z } from 'zod'

import { HttpApiClient } from '~/support/Http/HttpApiClient'
import type { HttpApiTransportResponse } from '~/support/Http/HttpApiTransportResponse'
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

const result: Promise<number> = client.request('/plans', {
  body: 'title',
  requestSchema,
  responseSchema,
  signal,
})
void result

const unknownBody: Promise<unknown> = client.request('/plans')
void unknownBody

// @ts-expect-error Schema 未指定の結果を特定の DTO と推測しない。
const unsafe: Promise<number> = client.request('/plans')
void unsafe

// @ts-expect-error Request body は request schema.input に従う。
void client.request('/plans', { body: 1, requestSchema })

// @ts-expect-error signal に AbortController を直接渡さない。
void client.request('/plans', { signal: new AbortController() })
