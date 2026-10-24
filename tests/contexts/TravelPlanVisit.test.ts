import { once } from 'node:events'
import { createServer } from 'node:http'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, effectScope } from 'vue'
import { renderToString } from 'vue/server-renderer'

import visitsGet from '../../server/api/travel-plans/[id]/visits.get'
import visitsPost from '../../server/api/travel-plans/[id]/visits.post'
import planGet from '../../server/api/travel-plans/[id].get'
import planPut from '../../server/api/travel-plans/[id].put'
import planPatch from '../../server/api/travel-plans/[id].patch'
import traceMiddleware from '../../server/middleware/TraceId'
import { PlaceStore } from '../../server/contexts/TravelPlanner/persistence/PlaceStore'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanVisitStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanVisitStore'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanVisitHttpApi'
import { TravelPlanVisitRepositoryError, TravelPlanVisitRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanVisitRepositoryError'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitListUseCase'
import { TravelPlanVisitAddUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanVisitAddUseCaseError'
import { TravelPlanVisitListUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanVisitListUseCaseError'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { UiError } from '~/framework/error/UiError'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { Loggers } from '~/support/Logging/Loggers'

const content = { plan_title: 'Visit test', destination: '京都', start_date: '2027-05-01', end_date: '2027-05-03', description: null, highlights: [] }
const unknown = '01a16700-0000-7000-8000-000000000099'
const placeId = PlaceId.parse(PlaceStore.list()[0]!.id)
const router = createRouter()
  .get('/api/travel-plans/:id/visits', visitsGet)
  .post('/api/travel-plans/:id/visits', visitsPost)
  .get('/api/travel-plans/:id', planGet)
  .put('/api/travel-plans/:id', planPut)
  .patch('/api/travel-plans/:id', planPatch)
const server = createServer(toNodeListener(createApp().use(traceMiddleware).use(router)))
let baseURL: string
const log = vi.spyOn(Loggers, 'error').mockImplementation(() => {})
const debug = vi.spyOn(Loggers, 'debug').mockImplementation(() => {})

beforeAll(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('Missing test server address')
  baseURL = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  const closed = once(server, 'close')
  server.close()
  await closed
  log.mockRestore()
  debug.mockRestore()
})

function newPlan() {
  return TravelPlanStore.create(content)
}

function pathFor(id: string) {
  return `/api/travel-plans/${id}/visits`
}

describe('Visit の実 HTTP / 保存契約', () => {
  it('空 GET 200 [] → POST 201 → GET、他 Plan からの同じ Place 参照を許し本体を変更しない', async () => {
    const first = newPlan()
    const second = newPlan()
    const beforePlaces = PlaceStore.list()
    const empty = await $fetch.raw(pathFor(first.id), { baseURL })
    expect(empty.status).toBe(200)
    expect(empty._data).toEqual([])
    for (const plan of [first, second]) {
      const result = await $fetch.raw(pathFor(plan.id), { baseURL, method: 'POST', body: { place_id: placeId } })
      expect(result.status).toBe(201)
      expect(result._data).toEqual({ place_id: placeId })
      expect(await $fetch(pathFor(plan.id), { baseURL })).toEqual([{ place_id: placeId }])
      expect(TravelPlanStore.findById(plan.id)).toEqual(plan)
    }
    expect(PlaceStore.list()).toEqual(beforePlaces)
    const returned = TravelPlanVisitStore.list(first.id)!
    returned.push(unknown)
    expect(TravelPlanVisitStore.list(first.id)).toEqual([placeId])
  })

  it('同一組の同時 POST は一件だけ201、残り409で部分保存を残さない', async () => {
    const plan = newPlan()
    const results = await Promise.all(Array.from({ length: 8 }, () => $fetch.raw(pathFor(plan.id), {
      baseURL, method: 'POST', body: { place_id: placeId }, retry: 0, ignoreResponseError: true,
    })))
    expect(results.filter(result => result.status === 201)).toHaveLength(1)
    expect(results.filter(result => result.status === 409)).toHaveLength(7)
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([placeId])
    expect(TravelPlanStore.findById(plan.id)).toEqual(plan)
  })

  it('未知 Plan / Place は404、未知 Plan の GET も404とし、全保存値を維持する', async () => {
    const plan = newPlan()
    const before = TravelPlanStore.list()
    for (const [id, body] of [[unknown, { place_id: placeId }], [plan.id, { place_id: unknown }]] as const) {
      const error = await $fetch(pathFor(id), { baseURL, method: 'POST', body, retry: 0 }).catch(error => error)
      expect(error.statusCode).toBe(404)
      expect(error.data.data.traceId).toBe(error.response.headers.get('x-trace-id'))
      expect(error.data.data).not.toHaveProperty('stack')
    }
    await expect($fetch(pathFor(unknown), { baseURL, retry: 0 })).rejects.toMatchObject({ statusCode: 404 })
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([])
    expect(TravelPlanVisitStore.list(unknown)).toBeUndefined()
    expect(TravelPlanStore.list()).toEqual(before)
  })

  it.each([
    {}, { place_id: null }, { place_id: 'demo' }, { place_id: 'provider-id' },
    { place_id: placeId.toUpperCase() }, { place_id: ` ${placeId}` },
    { place_id: placeId.replace('-7000-', '-4000-') },
    { place_id: placeId, travel_plan_id: unknown }, { place_id: placeId, extra: true },
  ])('不正 body %j は trace 付き422で保存しない', async (body) => {
    const plan = newPlan()
    const error = await $fetch(pathFor(plan.id), { baseURL, method: 'POST', body, retry: 0 }).catch(error => error)
    expect(error.statusCode).toBe(422)
    expect(error.data.data.code).toBe('INVALID_TRAVEL_PLAN_VISIT_REQUEST')
    expect(error.data.data.traceId).toBe(error.response.headers.get('x-trace-id'))
    expect(log.mock.lastCall?.[0].cause).toBeInstanceOf(Error)
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([])
  })

  it.each(['demo', '01A16700-0000-7000-8000-000000000099', '01a16700-0000-4000-8000-000000000099'])('不正 URL ID %s は GET / POST とも400', async (id) => {
    await expect($fetch(pathFor(id), { baseURL, retry: 0 })).rejects.toMatchObject({ statusCode: 400 })
    await expect($fetch(pathFor(id), { baseURL, method: 'POST', body: { place_id: placeId }, retry: 0 })).rejects.toMatchObject({ statusCode: 400 })
  })

  it.each(['%3Fother', '%253Fother', '%2Fother', '%ZZ'])('raw ID suffix %s は別 Plan / endpoint に alias せず保存しない', async (suffix) => {
    const plan = newPlan()
    for (const path of [pathFor(plan.id + suffix), pathFor(plan.id) + suffix]) {
      for (const method of ['GET', 'POST'] as const) {
        const response = await $fetch.raw(path, {
          baseURL, method, body: method === 'POST' ? { place_id: placeId } : undefined,
          retry: 0, ignoreResponseError: true,
        })
        // Router が handler へ到達させた不正 raw path は400、route 自体がなければ404。
        expect([400, 404]).toContain(response.status)
      }
    }
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([])
    expect(TravelPlanStore.findById(plan.id)).toEqual(plan)
  })

  it('Visit 追加後の PUT 全 Content 置換 / title-only PATCH でも関係と ID / status を保つ', async () => {
    const plan = newPlan()
    await $fetch(pathFor(plan.id), { baseURL, method: 'POST', body: { place_id: placeId } })
    await $fetch(`/api/travel-plans/${plan.id}`, { baseURL, method: 'PUT', body: { ...content, destination: '直島', plan_title: 'PUT 後' } })
    await $fetch(`/api/travel-plans/${plan.id}`, { baseURL, method: 'PATCH', body: { plan_title: 'Rename 後' } })
    const saved = TravelPlanStore.findById(plan.id)!
    expect(saved).toMatchObject({ id: plan.id, status: plan.status, destination: '直島', title: 'Rename 後' })
    expect(await $fetch(pathFor(plan.id), { baseURL })).toEqual([{ place_id: placeId }])
  })
})

describe('Visit Infrastructure / CQ UseCases', () => {
  it('実 HTTP の DTO を Domain に戻し、各 Command invocation の成功・重複失敗を通知する', async () => {
    const planId = TravelPlanId.parse(newPlan().id)
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient((url, options) => $fetch(url, {
      baseURL, method: options.method, body: JSON.stringify(options.body), headers: { 'content-type': 'application/json' }, retry: 0,
    })))
    const useCases = await resolveUseCases(repository)
    expect(useCases.add).not.toBe(useCases.secondAdd)
    await expect(useCases.list.execute(planId)).resolves.toEqual([])
    const scope = effectScope()
    const success = vi.fn()
    const failure = vi.fn()
    const command = scope.run(() => {
      const execution = createCommandExecution(useCases.add)
      execution.watch({ onSuccess: success, onFailure: failure })
      return execution
    })!
    await command.execute(planId, placeId)
    await command.execute(planId, placeId)
    expect(success).toHaveBeenCalledExactlyOnceWith({ travelPlanId: planId, placeId })
    expect(failure).toHaveBeenCalledOnce()
    expect(command.error.value).toMatchObject({ code: TravelPlanVisitAddUseCaseErrorCode.Duplicate })
    expect(command.error.value!.cause).toBeInstanceOf(TravelPlanVisitRepositoryError)
    expect(UiError.from(command.error.value).userMessage).toContain('すでに')
    expect(UiError.from(command.error.value).traceId).toBeDefined()
    await expect(useCases.list.execute(planId)).resolves.toEqual([{ travelPlanId: planId, placeId }])
    scope.stop()
  })

  it('未知 Plan / Place を Application Error に変換し、空一覧や成功へ変えない', async () => {
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient((url, options) => $fetch(url, {
      baseURL, method: options.method, body: JSON.stringify(options.body), headers: { 'content-type': 'application/json' }, retry: 0,
    })))
    const { list, add } = await resolveUseCases(repository)
    await expect(list.execute(TravelPlanId.parse(unknown))).rejects.toMatchObject({ code: TravelPlanVisitListUseCaseErrorCode.NotFound })
    await expect(add.execute(TravelPlanId.parse(newPlan().id), PlaceId.parse(unknown)))
      .rejects.toMatchObject({ code: TravelPlanVisitAddUseCaseErrorCode.NotFound })
  })

  it.each([
    [{ place_id: 'provider-id' }], [{ place_id: placeId, travel_plan_id: unknown }], { place_id: placeId },
  ])('不正 Visit 一覧 DTO %j を Domain として公開しない', async (response) => {
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async () => response))
    await expect(repository.list(TravelPlanId.parse(newPlan().id))).rejects.toMatchObject({ code: TravelPlanVisitRepositoryErrorCode.InvalidResponse })
  })

  it('成功 Response の Place ID が追加要求と異なる場合は成功として公開しない', async () => {
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async () => ({ place_id: unknown })))
    await expect(repository.add(TravelPlanId.parse(newPlan().id), placeId)).rejects.toMatchObject({ code: TravelPlanVisitRepositoryErrorCode.InvalidResponse })
  })

  it('runtime で Brand を迂回した不正 Place ID は送信前に拒否する', async () => {
    const transport = vi.fn(async () => ({ place_id: placeId }))
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(transport))
    // 外部 JS caller が型契約を破った場合の transport boundary を検証するための意図的な cast。
    await expect(repository.add(TravelPlanId.parse(newPlan().id), 'provider-id' as PlaceId))
      .rejects.toMatchObject({ code: TravelPlanVisitRepositoryErrorCode.InvalidRequest })
    expect(transport).not.toHaveBeenCalled()
  })

  it('取得不可の trace / cause を保ち、private message を UI へ公開しない', async () => {
    const original = Object.assign(new Error('private upstream failure'), {
      statusCode: 503,
      data: { data: { traceId: 'trace-visit-unavailable' } },
    })
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async () => { throw original }))
    const { list } = await resolveUseCases(repository)
    const error = await list.execute(TravelPlanId.parse(newPlan().id)).catch(error => error)
    expect(error.code).toBe(TravelPlanVisitListUseCaseErrorCode.Unavailable)
    expect(error.traceId).toBe('trace-visit-unavailable')
    expect(error.cause.cause.cause).toBe(original)
    expect(UiError.from(error).userMessage).not.toContain('private upstream failure')
  })
})

async function resolveUseCases(repository: TravelPlanVisitHttpApi) {

  let result!: { add: ReturnType<typeof useTravelPlanVisitAddUseCase>, secondAdd: ReturnType<typeof useTravelPlanVisitAddUseCase>, list: ReturnType<typeof useTravelPlanVisitListUseCase> }
  const app = createSSRApp(defineComponent({
    setup() {
      result = { add: useTravelPlanVisitAddUseCase(), secondAdd: useTravelPlanVisitAddUseCase(), list: useTravelPlanVisitListUseCase() }
      return () => null
    },
  }))
  registerTravelPlanVisitRepository(
    app,
    {},
    repository,
  )
  await renderToString(app)
  return result
}
