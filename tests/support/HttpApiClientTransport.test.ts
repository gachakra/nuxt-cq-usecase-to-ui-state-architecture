import { once } from 'node:events'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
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
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

let server: Server
let baseURL: string
const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')
const mappingId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790')
const traceId = 'fixture-response-trace'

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
    const url = request.url
    response.setHeader('content-type', 'application/json')
    if (url !== '/missing-trace') {
      response.setHeader('x-trace-id', url === '/empty-trace' ? '  ' : traceId)
    }

    if (url === '/delayed') {
      const timer = setTimeout(() => response.end(JSON.stringify({ count: '3' })), 1000)
      response.once('close', () => clearTimeout(timer))
      return
    }

    if (url === '/http-failure') {
      response.statusCode = 404
      response.end(JSON.stringify({ data: { traceId, code: 'FIXTURE_NOT_FOUND' } }))
      return
    }

    if (url?.startsWith('/api/travel-plans/')) {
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
    server.close(error => error ? reject(error) : resolve())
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
  })

  it('進行中の実 HTTP transport に中断を伝播し original reason を返す', async () => {
    const controller = new AbortController()
    const reason = new Error('cancelled')
    const arrived = once(server, 'request')
    const pending = createHttpApiClient()
        .request('/delayed', { signal: controller.signal })
        .catch(error => error)

    await arrived
    controller.abort(reason)

    expect(await pending).toBe(reason)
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
    expect(UiError.from(failure).userMessage).toBe('旅行プランのデータを正しく読み込めませんでした。')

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
