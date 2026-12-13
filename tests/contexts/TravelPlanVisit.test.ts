import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, effectScope } from 'vue'
import { renderToString } from 'vue/server-renderer'

import visitsGet from '../../server/api/travel-plans/[id]/visits.get'
import visitsPost from '../../server/api/travel-plans/[id]/visits.post'
import visitDelete from '../../server/api/travel-plans/[id]/visits/[visitId].delete'
import planGet from '../../server/api/travel-plans/[id].get'
import planPut from '../../server/api/travel-plans/[id].put'
import planPatch from '../../server/api/travel-plans/[id].patch'
import traceMiddleware from '../../server/middleware/TraceId'
import { PlaceStore } from '../../server/contexts/TravelPlanner/persistence/PlaceStore'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanVisitStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanVisitStore'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanVisitHttpApi'
import { TravelPlanVisitRepositoryError, TravelPlanVisitRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanVisitRepositoryError'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitRemoveUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitRemoveUseCase'
import { TravelPlanVisitRemoveUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanVisitRemoveUseCaseError'
import { useTravelPlanVisitListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitListUseCase'
import { TravelPlanVisitAddUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanVisitAddUseCaseError'
import { TravelPlanVisitListUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanVisitListUseCaseError'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { UiError } from '~/framework/error/UiError'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { TraceId } from '~/support/Tracing/TraceId'
import { Loggers } from '~/support/Logging/Loggers'

const content = {
  plan_title:         'Visit test',
  destination_region_ids: ['kansai' as const],
  start_date:         '2027-05-01',
  end_date:           '2027-05-03',
  description:        null,
  highlights:         [],
  place_ids_to_visit: []
}
const unknown = '01a16700-0000-7000-8000-000000000099'
const placeId = PlaceId.parse(PlaceStore.list()[0]!.id)
const router = createRouter()
    .delete('/api/travel-plans/:id/visits/:visitId', visitDelete)
    .get('/api/travel-plans/:id/visits', visitsGet)
    .post('/api/travel-plans/:id/visits', visitsPost)
    .get('/api/travel-plans/:id', planGet)
    .put('/api/travel-plans/:id', planPut)
    .patch('/api/travel-plans/:id', planPatch)
const server = createServer(toNodeListener(createApp()
    .use(traceMiddleware)
    .use(router)))
let baseURL: string
const log = vi.spyOn(Loggers, 'error')
    .mockImplementation(() => {})
const debug = vi.spyOn(Loggers, 'debug')
    .mockImplementation(() => {})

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
  it('同じ Region のコードでも Visit には指定できず、行き先の外にある Spot を追加できる', async () => {
    const plan = newPlan()
    const path = pathFor(plan.id)
    const outsideSpot = PlaceStore.list().find(spot => spot.region_id === RegionId.Shikoku)!
    await expect($fetch(path, { baseURL, method: 'POST', body: { place_id: RegionId.Kansai } }))
        .rejects.toMatchObject({ statusCode: 422 })
    expect(TravelPlanStore.findById(plan.id)).toEqual(plan)

    const response = await $fetch.raw(path, { baseURL, method: 'POST', body: { place_id: outsideSpot.id } })
    expect(response.status).toBe(201)
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([outsideSpot.id])
    expect(TravelPlanStore.findById(plan.id)?.destination_region_ids).toEqual(plan.destination_region_ids)
  })

  it('DELETE は対象の関係だけを204で削除し、再削除・再追加できる', async () => {
    const first = newPlan()
    const second = newPlan()
    const otherPlace = PlaceStore.list()[1]!.id
    const beforePlaces = PlaceStore.list()
    for (const plan of [first, second]) TravelPlanVisitStore.add(plan.id, placeId)
    TravelPlanVisitStore.add(first.id, otherPlace)
    const memberPath = `${pathFor(first.id)}/${TravelPlanStore.findById(first.id)!.visits.find(visit => visit.place_id === placeId)!.id}`
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await $fetch.raw(memberPath, { baseURL, method: 'DELETE' })
      expect(response.status).toBe(204)
      expect(await response.text()).toBe('')
      expect(TravelPlanVisitStore.list(first.id)).toEqual([otherPlace])
    }
    expect(TravelPlanVisitStore.list(second.id)).toEqual([placeId])
    expect(TravelPlanStore.findById(first.id)).toMatchObject({ ...first, visits: [{ place_id: otherPlace, id: expect.any(String) }] })
    expect(PlaceStore.list()).toEqual(beforePlaces)
    await $fetch(pathFor(first.id), { baseURL, method: 'POST', body: { place_id: placeId } })
    expect(TravelPlanVisitStore.list(first.id)).toEqual([otherPlace, placeId])
  })

  it('DELETE の未知 Plan は trace 付き404、未知Visitは204で既存関係を消さない', async () => {
    const plan = newPlan()
    TravelPlanVisitStore.add(plan.id, placeId)
    for (const path of [`${pathFor(unknown)}/${placeId}`]) {
      const error = await $fetch(path, { baseURL, method: 'DELETE', retry: 0 }).catch(error => error)
      expect(error.statusCode).toBe(404)
      expect(error.data.data.traceId).toBe(error.response.headers.get('x-trace-id'))
      expect(error.data.data).not.toHaveProperty('stack')
    }
    expect((await $fetch.raw(`${pathFor(plan.id)}/${unknown}`, { baseURL, method: 'DELETE' })).status).toBe(204)
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([placeId])
  })

  it.each(['demo', '%3Fother', '%253Fother', '%2Fother', '%ZZ'])('DELETE の不正な両 ID / raw path %s を alias させない', async (invalid) => {
    const plan = newPlan()
    TravelPlanVisitStore.add(plan.id, placeId)
    for (const path of [
      `${pathFor(plan.id + invalid)}/${placeId}`,
      `${pathFor(plan.id)}/${placeId}${invalid}`,
      `${pathFor(plan.id)}/${invalid}`,
    ]) {
      const response = await $fetch.raw(path, { baseURL, method: 'DELETE', retry: 0, ignoreResponseError: true })
      expect([400, 404]).toContain(response.status)
    }
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([placeId])
  })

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
      expect(result._data).toEqual({ id: expect.any(String), place_id: placeId })
      expect(TravelPlanVisitId.isValid(result._data.id)).toBe(true)
      expect(await $fetch(pathFor(plan.id), { baseURL })).toEqual(TravelPlanStore.findById(plan.id)!.visits)
      expect(TravelPlanStore.findById(plan.id)).toMatchObject({ ...plan, visits: [{ id: expect.any(String), place_id: placeId }] })
    }
    expect(PlaceStore.list()).toEqual(beforePlaces)
    const returned = TravelPlanVisitStore.list(first.id)!
    returned.push(unknown)
    expect(TravelPlanVisitStore.list(first.id)).toEqual([placeId])
  })

  it('同一組の同時 POST は一件だけ201、残り409で部分保存を残さない', async () => {
    const plan = newPlan()
    const results = await Promise.all(Array.from({ length: 8 }, () => $fetch.raw(pathFor(plan.id), {
      baseURL,
      method:              'POST',
      body:                { place_id: placeId },
      retry:               0,
      ignoreResponseError: true,
    })))
    expect(results.filter(result => result.status === 201)).toHaveLength(1)
    expect(results.filter(result => result.status === 409)).toHaveLength(7)
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([placeId])
    expect(TravelPlanStore.findById(plan.id)).toMatchObject({ ...plan, visits: [{ id: expect.any(String), place_id: placeId }] })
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
    await expect($fetch(pathFor(id), {
      baseURL,
      method: 'POST',
      body:   { place_id: placeId },
      retry:  0
    })).rejects.toMatchObject({ statusCode: 400 })
  })

  it.each(['%3Fother', '%253Fother', '%2Fother', '%ZZ'])('raw ID suffix %s は別 Plan / endpoint に alias せず保存しない', async (suffix) => {
    const plan = newPlan()
    for (const path of [pathFor(plan.id + suffix), pathFor(plan.id) + suffix]) {
      for (const method of ['GET', 'POST'] as const) {
        const response = await $fetch.raw(path, {
          baseURL,
          method,
          body:                method === 'POST' ? { place_id: placeId } : undefined,
          retry:               0,
          ignoreResponseError: true,
        })
        // Router が handler へ到達させた不正 raw path は400、route 自体がなければ404。
        expect([400, 404]).toContain(response.status)
      }
    }
    expect(TravelPlanVisitStore.list(plan.id)).toEqual([])
    expect(TravelPlanStore.findById(plan.id)).toEqual(plan)
  })

  it('Visit 追加後の PUT 全 Content 置換 / title-only PATCH でも関係と ID を保つ', async () => {
    const plan = newPlan()
    await $fetch(pathFor(plan.id), { baseURL, method: 'POST', body: { place_id: placeId } })
    await $fetch(`/api/travel-plans/${plan.id}`, {
      baseURL,
      method: 'PUT',
      body:   { ...(({ place_ids_to_visit, ...rest }) => rest)(content), destination_region_ids: ['shikoku'], plan_title: 'PUT 後', visits: TravelPlanStore.findById(plan.id)!.visits }
    })
    await $fetch(`/api/travel-plans/${plan.id}`, { baseURL, method: 'PATCH', body: { plan_title: 'Rename 後' } })
    const saved = TravelPlanStore.findById(plan.id)!
    expect(saved).toMatchObject({ id: plan.id, destination_region_ids: ['shikoku'], title: 'Rename 後' })
    expect(await $fetch(pathFor(plan.id), { baseURL })).toEqual(TravelPlanStore.findById(plan.id)!.visits)
  })
})

describe('Visit Infrastructure / CQ UseCases', () => {
  it('DELETE 204 の void result でも各 invocation の成功を通知し、失敗の trace / cause を保つ', async () => {
    const planId = TravelPlanId.parse(newPlan().id)
    TravelPlanVisitStore.add(planId, placeId)
    const visitId = TravelPlanVisitId.parse(TravelPlanStore.findById(planId)!.visits[0]!.id)
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async (url, options) => {
      const response = await $fetch.raw(url, {
        baseURL,
        method: options.method,
        retry:  0,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    }))
    const { remove } = await resolveUseCases(repository)
    const scope = effectScope()
    const success = vi.fn()
    const failure = vi.fn()
    const command = scope.run(() => {
      const execution = createCommandExecution(remove)
      execution.watch({ onSuccess: success, onFailure: failure })
      return execution
    })!
    try {
      await command.execute(planId, visitId)
      await command.execute(planId, visitId)
      expect(success).toHaveBeenCalledTimes(2)
      expect(command.isSuccess.value).toBe(true)
      expect(TravelPlanVisitStore.list(planId)).toEqual([])
      await command.execute(TravelPlanId.parse(unknown), visitId)
      expect(failure).toHaveBeenCalledOnce()
      expect(command.error.value).toMatchObject({ code: TravelPlanVisitRemoveUseCaseErrorCode.NotFound })
      expect(command.error.value!.cause).toBeInstanceOf(TravelPlanVisitRepositoryError)
      expect(UiError.from(command.error.value).traceId).toBeDefined()
    } finally {
      scope.stop()
    }
  })

  it('DELETE path の Place ID は adapter 内で encode し、HTTP 障害を safe Error へ変換する', async () => {
    const original = Object.assign(new Error('private delete failure'), { statusCode: 503 })
    const transport = vi.fn(async () => {
      throw original
    })
    const { remove } = await resolveUseCases(new TravelPlanVisitHttpApi(new HttpApiClient(transport)))
    const planId = TravelPlanId.parse(newPlan().id)
    // 型を破る外部 caller でも予約文字を path として解釈させない。
    const error = await remove
        .execute(planId, `${placeId}?other` as TravelPlanVisitId)
        .catch(error => error)
    expect(transport).toHaveBeenCalledExactlyOnceWith(`${pathFor(planId)}/${placeId}%3Fother`, {
      method: 'DELETE',
      body:   undefined,
    })
    expect(error.code).toBe(TravelPlanVisitRemoveUseCaseErrorCode.Unavailable)
    expect(error.cause.cause.cause).toBe(original)
    expect(UiError.from(error).userMessage).not.toContain('private delete failure')
  })

  it('実 HTTP の DTO を Domain に戻し、各 Command invocation の成功・重複失敗を通知する', async () => {
    const planId = TravelPlanId.parse(newPlan().id)
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async (url, options) => {
      const response = await $fetch.raw(url, {
        baseURL,
        method:  options.method,
        body:    JSON.stringify(options.body),
        headers: { 'content-type': 'application/json' },
        retry:   0,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    }))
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
    expect(success).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), travelPlanId: planId, placeId })
    expect(failure).toHaveBeenCalledOnce()
    expect(command.error.value).toMatchObject({ code: TravelPlanVisitAddUseCaseErrorCode.Duplicate })
    expect(command.error.value!.cause).toBeInstanceOf(TravelPlanVisitRepositoryError)
    expect(UiError.from(command.error.value).userMessage).toContain('すでに')
    expect(UiError.from(command.error.value).traceId).toBeDefined()
    await expect(useCases.list.execute(planId)).resolves.toEqual([{ id: expect.any(String), travelPlanId: planId, placeId }])
    scope.stop()
  })

  it('型を迂回した Region ID は Visit 追加用 Repository を呼ぶ前に拒否する', async () => {
    const transport = vi.fn()
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(transport))
    const { add } = await resolveUseCases(repository)
    await expect(add.execute(TravelPlanId.parse(newPlan().id), RegionId.Kansai as unknown as PlaceId))
        .rejects.toMatchObject({ code: TravelPlanVisitAddUseCaseErrorCode.InvalidInput })
    expect(transport).not.toHaveBeenCalled()
  })

  it('未知 Plan / Place を Application Error に変換し、空一覧や成功へ変えない', async () => {
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async (url, options) => {
      const response = await $fetch.raw(url, {
        baseURL,
        method:  options.method,
        body:    JSON.stringify(options.body),
        headers: { 'content-type': 'application/json' },
        retry:   0,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    }))
    const { list, add } = await resolveUseCases(repository)
    await expect(list.execute(TravelPlanId.parse(unknown))).rejects.toMatchObject({ code: TravelPlanVisitListUseCaseErrorCode.NotFound })
    await expect(add.execute(TravelPlanId.parse(newPlan().id), PlaceId.parse(unknown)))
        .rejects.toMatchObject({ code: TravelPlanVisitAddUseCaseErrorCode.NotFound })
  })

  it.each([
    [{ place_id: 'provider-id' }], [{ place_id: placeId, travel_plan_id: unknown }], { place_id: placeId },
  ])('不正 Visit 一覧 DTO %j を Domain として公開しない', async (response) => {
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async () => ({ body: response, traceId: undefined })))
    await expect(repository.list(TravelPlanId.parse(newPlan().id))).rejects.toMatchObject({ code: TravelPlanVisitRepositoryErrorCode.InvalidResponse })
  })

  it('成功 Response の Place ID が追加要求と異なる場合は成功として公開しない', async () => {
    const traceId = TraceId.parse('visit-mismatch')
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async () => ({
      body: { id: unknown, place_id: unknown },
      traceId,
    })))
    const failure = await repository.add(TravelPlanId.parse(newPlan().id), placeId).catch(error => error)
    expect(failure).toMatchObject({ code: TravelPlanVisitRepositoryErrorCode.InvalidResponse, traceId })
    expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
    expect(failure.cause.cause).toMatchObject({ name: 'TravelPlanVisitResponseMismatchError' })
  })

  it('runtime で Brand を迂回した不正 Place ID は送信前に拒否する', async () => {
    const transport = vi.fn(async () => ({ body: { place_id: placeId }, traceId: undefined }))
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(transport))
    // 外部 JS caller が型契約を破った場合の transport boundary を検証するための意図的な cast。
    await expect(repository.add(TravelPlanId.parse(newPlan().id), 'provider-id' as PlaceId))
        .rejects.toMatchObject({ code: TravelPlanVisitRepositoryErrorCode.InvalidRequest })
    expect(transport).not.toHaveBeenCalled()
  })

  it('取得不可の trace / cause を保ち、private message を UI へ公開しない', async () => {
    const original = Object.assign(new Error('private upstream failure'), {
      statusCode: 503,
      data:       { data: { traceId: 'trace-visit-unavailable' } },
    })
    const repository = new TravelPlanVisitHttpApi(new HttpApiClient(async () => {
      throw original
    }))
    const { list } = await resolveUseCases(repository)
    const error = await list.execute(TravelPlanId.parse(newPlan().id))
        .catch(error => error)
    expect(error.code).toBe(TravelPlanVisitListUseCaseErrorCode.Unavailable)
    expect(error.traceId).toBe('trace-visit-unavailable')
    expect(error.cause.cause.cause).toBe(original)
    expect(UiError.from(error).userMessage).not.toContain('private upstream failure')
  })
})

async function resolveUseCases(repository: TravelPlanVisitHttpApi) {

  let result!: {
    remove:    ReturnType<typeof useTravelPlanVisitRemoveUseCase>,
    add:       ReturnType<typeof useTravelPlanVisitAddUseCase>,
    secondAdd: ReturnType<typeof useTravelPlanVisitAddUseCase>,
    list:      ReturnType<typeof useTravelPlanVisitListUseCase>
  }
  const app = createSSRApp(defineComponent({
    setup() {

      result = {
        remove:    useTravelPlanVisitRemoveUseCase(),
        add:       useTravelPlanVisitAddUseCase(),
        secondAdd: useTravelPlanVisitAddUseCase(),
        list:      useTravelPlanVisitListUseCase()
      }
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
