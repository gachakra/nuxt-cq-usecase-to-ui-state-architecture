import { describe, expect, it, vi } from 'vitest'
import { z, ZodError } from 'zod'

import { AppError } from '~/framework/error/AppError'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import type { HttpApiTransportResponse } from '~/support/Http/HttpApiTransportResponse'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { ApiError } from '~/support/Http/errors/ApiError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { TraceId } from '~/support/Tracing/TraceId'

describe('HttpApiClient', () => {
  it('requestSchema の parse output を実際の HTTP body に使う', async () => {
    const transport = vi.fn(async () => ({ body: { ok: true }, traceId: undefined }))
    const client = new HttpApiClient(transport)
    const requestSchema = z.string()
        .transform(value => ({ title: value.trim() }))

    await client.request('/plans', {
      body:   '  title  ',
      method: HttpMethod.Patch,
      requestSchema,
    })

    expect(transport).toHaveBeenCalledExactlyOnceWith('/plans', {
      body:   { title: 'title' },
      method: HttpMethod.Patch,
    })
  })

  it('request contract 違反なら送信せず original ZodError を cause に保持する', async () => {
    const transport = vi.fn(async () => ({ body: undefined, traceId: undefined }))
    const client = new HttpApiClient(transport)

    const failure = await client
        .request('/plans', {
          body:          'invalid' as unknown as number,
          requestSchema: z.number(),
        })
        .catch(error => error)

    expect(transport).not.toHaveBeenCalled()
    expect(failure).toBeInstanceOf(ApiRequestSchemaContractError)
    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).not.toBeInstanceOf(AppError)
    expect(failure.cause).toBeInstanceOf(ZodError)
  })

  it('responseSchema の parse output を返す', async () => {
    const client = new HttpApiClient(async () => ({ body: { count: '3' }, traceId: undefined }))
    const responseSchema = z.object({ count: z.coerce.number() })

    await expect(client.request('/plans', { responseSchema })).resolves.toEqual({ data: { count: 3 }, meta: { traceId: undefined } })
  })

  it('response contract 違反なら original ZodError を cause に保持する', async () => {
    const client = new HttpApiClient(async () => ({ body: { count: 'invalid' }, traceId: undefined }))

    const failure = await client
        .request('/plans', {
          responseSchema: z.object({ count: z.number() }),
        })
        .catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.cause).toBeInstanceOf(ZodError)
  })

  it.each([
    { statusCode: 404, expectedStatus: 404 },
    { status: 599, expectedStatus: 599 },
    { expectedStatus: undefined },
  ])('transport failure を status $expectedStatus とともに正規化する', async ({
    statusCode,
    status,
    expectedStatus
  }) => {
    const original = Object.assign(new Error('transport failure'), { statusCode, status })
    const client = new HttpApiClient(async () => {
      throw original
    })

    const failure = await client
        .request('/plans')
        .catch(error => error)

    expect(failure).toBeInstanceOf(HttpApiError)
    expect(failure.status).toBe(expectedStatus)
    expect(failure.cause).toBe(original)
  })

  it('responseSchema がなければ external value をそのまま返す', async () => {
    const external = { arbitrary: true }
    const client = new HttpApiClient(async () => ({ body: external, traceId: undefined }))

    const response = await client.request('/plans')
    expect(response.data).toBe(external)
    expect(response.meta).toEqual({ traceId: undefined })
  })

  it('並行する正常 response も各 data と trace を対応付ける', async () => {
    const firstResponse = Promise.withResolvers<HttpApiTransportResponse>()
    const firstData = { count: '1' }
    const secondData = { count: '2' }
    const firstTrace = TraceId.parse('first-success')
    const secondTrace = TraceId.parse('second-success')
    const client = new HttpApiClient(async request => request === '/first'
        ? firstResponse.promise
        : { body: secondData, traceId: secondTrace })
    const first = client.request('/first')
    const second = await client.request('/second', { responseSchema: z.object({ count: z.coerce.number() }) })
    firstResponse.resolve({ body: firstData, traceId: firstTrace })

    expect(second).toEqual({ data: { count: 2 }, meta: { traceId: secondTrace } })
    const response = await first
    expect(response.data).toBe(firstData)
    expect(response.meta.traceId).toBe(firstTrace)
  })

  it('同じ応答の traceId と original ZodError instance を保持する', async () => {
    const traceId = TraceId.parse('schema-response-trace')
    const original = z.number().safeParse('bad').error!
    const responseSchema = z.unknown().transform(() => {
      throw original
    })
    const client = new HttpApiClient(async () => ({ body: 'bad', traceId }))

    const failure = await client.request('/plans', { responseSchema }).catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.cause).toBe(original)
    expect(failure.traceId).toBe(traceId)
  })

  it('trace 欠落時は undefined のままとし、request failure に trace を作らない', async () => {
    const client = new HttpApiClient(async () => ({ body: null, traceId: undefined }))
    const failure = await client.request('/plans', { responseSchema: z.number() }).catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.traceId).toBeUndefined()

    const requestFailure = await client.request('/plans', {
      body:          'bad' as unknown as number,
      requestSchema: z.number(),
    }).catch(error => error)

    expect(requestFailure).toBeInstanceOf(ApiRequestSchemaContractError)
    expect(requestFailure).not.toHaveProperty('traceId')
  })

  it('非 ZodError の schema callback failure は同じ値のまま伝える', async () => {
    const original = new Error('callback failure')
    const schema = z.unknown().transform(() => {
      throw original
    })
    const transport = vi.fn(async () => ({ body: null, traceId: TraceId.parse('response') }))
    const client = new HttpApiClient(transport)

    await expect(client.request('/plans', { requestSchema: schema })).rejects.toBe(original)
    expect(transport).not.toHaveBeenCalled()
    await expect(client.request('/plans', { responseSchema: schema })).rejects.toBe(original)
  })

  it('同じ Client の並行応答が逆順で完了しても trace を混同しない', async () => {
    const firstResponse = Promise.withResolvers<HttpApiTransportResponse>()
    const firstTrace = TraceId.parse('first')
    const secondTrace = TraceId.parse('second')
    const client = new HttpApiClient(async request => request === '/first'
        ? firstResponse.promise
        : { body: 'bad', traceId: secondTrace })
    const schema = z.number()
    const first = client.request('/first', { responseSchema: schema }).catch(error => error)
    const second = await client.request('/second', { responseSchema: schema }).catch(error => error)

    firstResponse.resolve({ body: null, traceId: firstTrace })

    expect(second).toMatchObject({ traceId: secondTrace })
    expect(await first).toMatchObject({ traceId: firstTrace })
  })

  it('中断済みなら validation より前に original reason で拒否し送信しない', async () => {
    const controller = new AbortController()
    const reason = { kind: 'cancelled' }
    controller.abort(reason)
    const transport = vi.fn(async () => ({ body: null, traceId: undefined }))
    const client = new HttpApiClient(transport)

    await expect(client.request('/plans', {
      signal:        controller.signal,
      requestSchema: z.number(),
    })).rejects.toBe(reason)
    expect(transport).not.toHaveBeenCalled()
  })

  it('同じ signal を transport へ渡し、reject 時に original reason を保持する', async () => {
    const controller = new AbortController()
    const reason = new Error('cancelled')
    const transport = vi.fn(async () => {
      controller.abort(reason)
      throw new Error('transport abort wrapper')
    })
    const client = new HttpApiClient(transport)

    await expect(client.request('/plans', { signal: controller.signal })).rejects.toBe(reason)
    expect(transport).toHaveBeenCalledExactlyOnceWith('/plans', {
      body:   undefined,
      method: undefined,
      signal: controller.signal,
    })
  })

  it('signal 非対応 transport の後着成功を採用せず、response parse を実行しない', async () => {
    const controller = new AbortController()
    const reason = new Error('cancelled')
    const response = Promise.withResolvers<HttpApiTransportResponse>()
    const transform = vi.fn(value => value)
    const client = new HttpApiClient(async () => response.promise)
    const pending = client.request('/plans', {
      signal:         controller.signal,
      responseSchema: z.unknown().transform(transform),
    })

    controller.abort(reason)
    response.resolve({ body: 42, traceId: undefined })

    await expect(pending).rejects.toBe(reason)
    expect(transform).not.toHaveBeenCalled()
  })

  it('複数 request で options を再利用しても各呼出しの signal を保持する', async () => {
    const firstController = new AbortController()
    const secondController = new AbortController()
    const firstResponse = Promise.withResolvers<HttpApiTransportResponse>()
    const secondResponse = Promise.withResolvers<HttpApiTransportResponse>()
    const client = new HttpApiClient(async request => request === '/first'
        ? firstResponse.promise
        : secondResponse.promise)
    const options = { signal: firstController.signal }

    const first = client.request('/first', options)
    options.signal = secondController.signal
    const second = client.request('/second', options)

    const reason = new Error('first request cancelled')
    firstController.abort(reason)
    secondResponse.resolve({ body: 'second', traceId: undefined })
    firstResponse.resolve({ body: 'first', traceId: undefined })

    await expect(second).resolves.toEqual({ data: 'second', meta: { traceId: undefined } })
    await expect(first).rejects.toBe(reason)
  })
})
