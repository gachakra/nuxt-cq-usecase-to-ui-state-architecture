import { once } from 'node:events'
import { createServer } from 'node:http'
import type { Server, ServerResponse } from 'node:http'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import type { FetchOptions } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { z, ZodError } from 'zod'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { UiError } from '~/framework/error/UiError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { Errors } from '~/support/Error/Errors'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

let server: Server
let baseURL: string
const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')
const mappingId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790')
const traceId = 'fixture-response-trace'
const malformedJson = '{"count":'
const requestCounts = new Map<string, number>()
const committedMutations: string[] = []

// 実 ofetch の decode / raw / error handling を利用し、接続先だけ制御する。
// Nuxt の生成型、SSR local fetch、hydration 自体の実証とは区別する。
vi.mock('#imports', async () => {
  const { $fetch } = await import('ofetch')
  return {
    $fetch: Object.assign(
        (request: string, options: FetchOptions) => $fetch(request, { ...options, baseURL }),
        { raw: (request: string, options: FetchOptions) => $fetch.raw(request, { ...options, baseURL }) },
    ),
  }
})

beforeAll(async () => {

  server = createServer((request, response) => {
    const url = request.url ?? ''
    const attempts = (requestCounts.get(url) ?? 0) + 1
    requestCounts.set(url, attempts)
    response.setHeader('content-type', 'application/json')
    if (url !== '/missing-trace') {
      response.setHeader('x-trace-id', url === '/empty-trace' ? '  ' : traceId)
    }

    if (url === '/delayed') {
      // 応答を完了させず、Client の中断による close だけを観測する。
      response.flushHeaders()
      return
    }

    if (url === '/malformed-json') {
      response.end(malformedJson)
      return
    }

    if (url === '/incomplete-body') {
      response.setHeader('connection', 'close')
      response.setHeader('content-length', '100')
      response.end(malformedJson)
      return
    }

    if (url === '/http-failure') {
      response.statusCode = 404
      response.end(JSON.stringify({ data: { traceId, code: 'FIXTURE_NOT_FOUND' } }))
      return
    }

    if (url === '/header-only-failure') {
      response.statusCode = 404
      response.end(JSON.stringify({ data: { code: 'FIXTURE_NOT_FOUND' } }))
      return
    }

    if (url === '/retry-post' || (url === '/retry-get' && attempts === 1)) {
      response.statusCode = 503
      response.end(JSON.stringify({ data: { traceId } }))
      return
    }

    const isCreate = url === '/create' && request.method === HttpMethod.Post
    const isUpdate = url === '/update' && request.method === HttpMethod.Put
    if (isCreate || isUpdate) {
      committedMutations.push(url)
      response.statusCode = isCreate ? 201 : 200
      response.end(JSON.stringify({ count: '3' }))
      return
    }

    if (url.startsWith('/api/travel-plans/')) {
      const mappingFailure = url.endsWith(mappingId)
      response.end(JSON.stringify({
        id:                     mappingFailure ? mappingId : planId,
        title:                  mappingFailure ? '   ' : '旅',
        destination_region_ids: ['shikoku'],
        start_date:             '2026-10-11',
        end_date:               null,
        highlights:             mappingFailure ? [] : null,
        visits:                 [],
      }))
      return
    }

    response.end(JSON.stringify({ count: '3' }))
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('HTTP test server did not bind a TCP address.')
  }
  baseURL = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error)
        return
      }

      resolve()
    })
    // 検証が失敗しても未完了の fixture 応答で teardown が待ち続けないようにする。
    server.closeAllConnections()
  })
})

function resolveFindUseCase() {
  const app = createSSRApp({ render: () => null })
  registerTravelPlanRepository(app, {} as PublicRuntimeConfig)
  return app.runWithContext(useTravelPlanFindUseCase)
}

describe('createHttpApiClient / real ofetch response boundary', () => {
  it('decode 済み body の Schema output と schema 未指定の body を返す', async () => {
    const client = createHttpApiClient()

    await expect(client.request('/valid', { responseSchema: z.object({ count: z.coerce.number() }) }))
        .resolves.toEqual({ count: 3 })
    await expect(client.request('/valid')).resolves.toEqual({ count: '3' })
  })

  it.each([
    { path: '/valid', expectedTrace: traceId },
    { path: '/missing-trace', expectedTrace: undefined },
    { path: '/empty-trace', expectedTrace: undefined },
  ])('schema failure は同じ HTTP 応答の trace を保持する $path', async ({ path, expectedTrace }) => {
    const client = createHttpApiClient()
    const failure = await client.request(path, { responseSchema: z.number() }).catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.cause).toBeInstanceOf(ZodError)
    expect(failure.traceId).toBe(expectedTrace)
  })

  it('既存の非成功 HTTP status と H3-style error body を保持する', async () => {
    const failure = await createHttpApiClient().request('/http-failure').catch(error => error)

    expect(failure).toBeInstanceOf(HttpApiError)
    expect(failure.status).toBe(404)
    expect(failure.cause.data.data.traceId).toBe(traceId)
    expect(Errors.extractTraceId(failure)).toBe(traceId)
  })

  it('非成功 HTTP で Header だけにある trace は既存の Error chain へ投影しない', async () => {
    const failure = await createHttpApiClient().request('/header-only-failure').catch(error => error)

    expect(failure).toBeInstanceOf(HttpApiError)
    expect(failure.status).toBe(404)
    expect(failure.cause.response.headers.get('x-trace-id')).toBe(traceId)
    expect(Errors.extractTraceId(failure)).toBeUndefined()
  })

  it('ofetch が文字列を返す malformed JSON は Schema で検証し、応答 trace を保持する', async () => {
    const client = createHttpApiClient()

    await expect(client.request('/malformed-json')).resolves.toBe(malformedJson)

    const schema = z.object({ count: z.number() })
    const failure = await client.request('/malformed-json', { responseSchema: schema }).catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.cause).toBeInstanceOf(ZodError)
    expect(failure.traceId).toBe(traceId)
  })

  it('本文読み取りが失敗した応答は既存どおり transport failure とし再送しない', async () => {
    const failure = await createHttpApiClient().request('/incomplete-body').catch(error => error)

    expect(failure).toBeInstanceOf(HttpApiError)
    expect(failure.cause).toBeInstanceOf(TypeError)
    expect(failure.status).toBeUndefined()
    expect(Errors.extractTraceId(failure)).toBeUndefined()
    expect(requestCounts.get('/incomplete-body')).toBe(1)
  })

  it('既存の ofetch retry は GET の再試行だけを行う', async () => {
    const client = createHttpApiClient()

    await expect(client.request('/retry-get', { method: HttpMethod.Get })).resolves.toEqual({ count: '3' })
    await expect(client.request('/retry-post', { method: HttpMethod.Post })).rejects.toMatchObject({ status: 503 })

    expect(requestCounts.get('/retry-get')).toBe(2)
    expect(requestCounts.get('/retry-post')).toBe(1)
  })

  it.each([
    { path: '/create', method: HttpMethod.Post },
    { path: '/update', method: HttpMethod.Put },
  ])('成功した $method の応答 Schema 違反で mutation を再送しない', async ({ path, method }) => {
    const failure = await createHttpApiClient()
        .request(path, { method, responseSchema: z.object({ count: z.number() }) })
        .catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.traceId).toBe(traceId)
    expect(committedMutations.filter(committedPath => committedPath === path)).toEqual([path])
    expect(requestCounts.get(path)).toBe(1)
  })

  it('進行中の実 HTTP connection が閉じ、original reason が返る', async () => {
    const controller = new AbortController()
    const reason = new Error('cancelled')
    const arrived = once(server, 'request')
    const pending = createHttpApiClient()
        .request('/delayed', { signal: controller.signal })
        .catch(error => error)

    const [, response] = await arrived as [unknown, ServerResponse]
    const closed = once(response, 'close')
    controller.abort(reason)

    expect(await pending).toBe(reason)
    await closed
    expect(response.writableEnded).toBe(false)
    expect(requestCounts.get('/delayed')).toBe(1)
  })

  it('Find の不正 DTO の trace を Repository / UseCase / UI-safe payload まで保つ', async () => {
    const failure = await resolveFindUseCase().execute(planId).catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause.cause).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.cause.cause.cause).toBeInstanceOf(ZodError)
    expect(failure.traceId).toBe(traceId)
    expect(failure.cause.traceId).toBe(traceId)
    expect(failure.cause.cause.traceId).toBe(traceId)

    const uiError = UiError.from(failure)
    expect(uiError.userMessage).toBe('旅行プランのデータを正しく読み込めませんでした。')
    expect(uiError.traceId).toBe(traceId)

    const payload = JSON.parse(JSON.stringify(UseCaseErrorPayload.from(failure)))
    expect(payload).toEqual({
      type:        'use-case-error',
      code:        'INVALID_TRAVEL_PLAN_DATA',
      userMessage: '旅行プランのデータを正しく読み込めませんでした。',
      traceId,
    })
    expect(UiError.from({ data: payload }).traceId).toBe(traceId)
  })

  it('空白 title の Mapper failure は trace 保持の対象外であることを記録する', async () => {
    const failure = await resolveFindUseCase().execute(mappingId).catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause.cause).toBeInstanceOf(RangeError)
    expect(failure.traceId).toBeUndefined()
  })
})
