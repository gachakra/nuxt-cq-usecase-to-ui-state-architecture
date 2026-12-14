import { once } from 'node:events'
import { createServer } from 'node:http'
import type { Server, ServerResponse } from 'node:http'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import type { FetchOptions } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { z, ZodError } from 'zod'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanCreateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import { useTravelPlanUpdateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanUpdateUseCase'
import { TravelPlanCreateUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanCreateUseCaseError'
import { TravelPlanRenameUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import { TravelPlanUpdateUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUpdateUseCaseError'
import { UiError } from '~/framework/error/UiError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { Errors } from '~/support/Error/Errors'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

let server: Server
let baseURL: string
const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')
const mappingId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790')
const traceId = 'fixture-response-trace'
const malformedJson = '{"count":'
const requestCounts = new Map<string, number>()
const committedMutations: string[] = []
const planMutationCounts = new Map<string, number>()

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

    const isPlanCreate = url === '/api/travel-plans' && request.method === HttpMethod.Post
    if (isPlanCreate || url.startsWith('/api/travel-plans/')) {
      const mappingFailure = isPlanCreate || url.endsWith(mappingId)
      if (request.method === HttpMethod.Post || request.method === HttpMethod.Patch || request.method === HttpMethod.Put) {
        planMutationCounts.set(request.method, (planMutationCounts.get(request.method) ?? 0) + 1)
        response.statusCode = isPlanCreate ? 201 : 200
        request.resume()
      }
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

function resolveUseCases() {
  const app = createSSRApp({ render: () => null })
  registerTravelPlanRepository(app, {} as PublicRuntimeConfig)
  return app.runWithContext(() => ({
    find:   useTravelPlanFindUseCase(),
    create: useTravelPlanCreateUseCase(),
    rename: useTravelPlanRenameUseCase(),
    update: useTravelPlanUpdateUseCase(),
  }))
}

describe('createHttpApiClient / real ofetch response boundary', () => {
  it('decode 済み body の Schema output と schema 未指定の body を返す', async () => {
    const client = createHttpApiClient()

    await expect(client.request('/valid', { responseSchema: z.object({ count: z.coerce.number() }) }))
        .resolves.toEqual({ data: { count: 3 }, meta: { traceId } })
    await expect(client.request('/valid')).resolves.toEqual({ data: { count: '3' }, meta: { traceId } })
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

    await expect(client.request('/malformed-json')).resolves.toEqual({ data: malformedJson, meta: { traceId } })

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

    await expect(client.request('/retry-get', { method: HttpMethod.Get })).resolves.toEqual({ data: { count: '3' }, meta: { traceId } })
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
    const failure = await resolveUseCases().find.execute(planId).catch(error => error)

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

  it('空白 title の Mapper failure も Repository / UseCase / UI-safe payload まで trace を保持する', async () => {
    const failure = await resolveUseCases().find.execute(mappingId).catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause.cause).toBeInstanceOf(ApiResponseMappingError)
    expect(failure.cause.cause.cause).toBeInstanceOf(TravelPlanInvariantError)
    expect(failure.cause.cause.cause.code).toBe(TravelPlanInvariantErrorCode.InvalidTitleLength)
    expect(failure.traceId).toBe(traceId)
    expect(failure.cause.traceId).toBe(traceId)
    expect(failure.cause.cause.traceId).toBe(traceId)
    expect(UiError.from(failure)).toMatchObject({
      code:        'INVALID_TRAVEL_PLAN_DATA',
      userMessage: '旅行プランのデータを正しく読み込めませんでした。',
      traceId,
    })
    const payload = JSON.parse(JSON.stringify(UseCaseErrorPayload.from(failure)))
    expect(payload).toEqual({
      type:        'use-case-error',
      code:        'INVALID_TRAVEL_PLAN_DATA',
      userMessage: '旅行プランのデータを正しく読み込めませんでした。',
      traceId,
    })
    expect(UiError.from({ data: payload }).traceId).toBe(traceId)
  })

  it('有効な入力の POST / PATCH / PUT 成功応答の再構成 failure は入力不正にせず再送しない', async () => {
    const { create, rename, update } = resolveUseCases()
    const input = {
      title:                '旅',
      destinationRegionIds: ['shikoku'] as const,
      startDate:            '2026-10-11',
      endDate:              undefined,
      highlights:           [],
    }
    const operations = [
      {
        method: HttpMethod.Post, ErrorType: TravelPlanCreateUseCaseError,
        message: '旅行プランの作成に失敗しました。',
        execute: () => create.execute({ ...input, placeIdsToVisit: [] }),
      },
      {
        method: HttpMethod.Patch, ErrorType: TravelPlanRenameUseCaseError,
        message: 'プラン名の保存に失敗しました。',
        execute: () => rename.execute(mappingId, input.title),
      },
      {
        method: HttpMethod.Put, ErrorType: TravelPlanUpdateUseCaseError,
        message: '旅行プランの保存に失敗しました。',
        execute: () => update.execute(mappingId, { ...input, visits: [] }),
      },
    ]

    for (const { method, ErrorType, message, execute } of operations) {
      const before = planMutationCounts.get(method) ?? 0
      const failure = await execute().catch(error => error)

      expect(failure).toBeInstanceOf(ErrorType)
      expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
      expect(failure.cause.cause).toBeInstanceOf(ApiResponseMappingError)
      expect(failure.cause.cause.cause).toBeInstanceOf(TravelPlanInvariantError)
      expect(failure.cause.cause.cause.code).toBe(TravelPlanInvariantErrorCode.InvalidTitleLength)
      expect(UiError.from(failure)).toMatchObject({ code: 'UNEXPECTED', userMessage: message, traceId })
      expect(planMutationCounts.get(method)).toBe(before + 1)
    }
  })

  it('同じ title invariant の入力不正は HTTP を発行せず InvalidTitle になる', async () => {
    const { create, rename, update } = resolveUseCases()
    const input = {
      title:                '   ',
      destinationRegionIds: ['shikoku'] as const,
      startDate:            '2026-10-11',
      endDate:              undefined,
      highlights:           [],
    }
    const before = [...planMutationCounts.entries()]
    for (const execute of [
      () => create.execute({ ...input, placeIdsToVisit: [] }),
      () => rename.execute(mappingId, input.title),
      () => update.execute(mappingId, { ...input, visits: [] }),
    ]) {
      const failure = await execute().catch(error => error)
      expect(failure.cause).toBeInstanceOf(TravelPlanInvariantError)
      expect(failure.cause.code).toBe(TravelPlanInvariantErrorCode.InvalidTitleLength)
      expect(UiError.from(failure)).toMatchObject({
        code:        'INVALID_TITLE',
        userMessage: 'プラン名は1〜80文字で入力してください。',
      })
      expect(failure.traceId).toBeUndefined()
    }
    expect([...planMutationCounts.entries()]).toEqual(before)
  })

  it.each(['/missing-trace', '/empty-trace'])('正常結果の trace 欠落を undefined として保持する %s', async path => {
    await expect(createHttpApiClient().request(path)).resolves.toEqual({
      data: { count: '3' },
      meta: { traceId: undefined },
    })
  })
})
