import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'

import postPlan from '../../server/api/travel-plans/index.post'
import listPlans from '../../server/api/travel-plans/index.get'
import findPlan from '../../server/api/travel-plans/[id].get'
import putPlan from '../../server/api/travel-plans/[id].put'
import renamePlan from '../../server/api/travel-plans/[id].patch'
import postVisit from '../../server/api/travel-plans/[id]/visits.post'
import deleteVisit from '../../server/api/travel-plans/[id]/visits/[visitId].delete'
import traceMiddleware from '../../server/middleware/TraceId'
import { PlaceStore } from '../../server/contexts/TravelPlanner/persistence/PlaceStore'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanVisitStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanVisitStore'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanMapper } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/mappers/TravelPlanMapper'
import { TravelPlanHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { TravelPlanCreateRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanCreateRequestSchema'
import { TravelPlanResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { TravelPlanRepositoryError, TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanCreateUseCaseError, TravelPlanCreateUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanCreateUseCaseError'
import { TravelPlanUpdateUseCaseError, TravelPlanUpdateUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUpdateUseCaseError'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { useTravelPlanCreateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase'
import { useTravelPlanUpdateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanUpdateUseCase'
import { TravelPlanFindUseCaseError, TravelPlanFindUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { UiError } from '~/framework/error/UiError'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import type { HttpApiTransport } from '~/support/Http/HttpApiClient'
import { TraceId } from '~/support/Tracing/TraceId'
import { Loggers } from '~/support/Logging/Loggers'

const placeIds = PlaceStore
    .list()
    .slice(0, 2)
    .map(place => PlaceId.parse(place.id))
const unknownPlace = '01a16700-0000-7000-8000-000000000099'
const body = {
  plan_title:         '一括保存の旅',
  destination_region_ids: [RegionId.Shikoku, RegionId.Chugoku],
  start_date:         '2027-05-01',
  end_date:           '2027-05-03',
  description:        null,
  highlights:         ['庭園'],
  place_ids_to_visit: placeIds,
}
const router = createRouter()
    .post('/api/travel-plans', postPlan)
    .get('/api/travel-plans', listPlans)
    .get('/api/travel-plans/:id', findPlan)
    .put('/api/travel-plans/:id', putPlan)
    .patch('/api/travel-plans/:id', renamePlan)
    .post('/api/travel-plans/:id/visits', postVisit)
    .delete('/api/travel-plans/:id/visits/:visitId', deleteVisit)
const server = createServer(toNodeListener(createApp()
    .use(traceMiddleware)
    .use(router)))
let baseURL: string

beforeAll(async () => {
  vi.spyOn(Loggers, 'error')
      .mockImplementation(() => undefined)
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
  vi.restoreAllMocks()
})

describe('Plan / Visit 一括保存の実 HTTP contract', () => {
  it('保存レコードの Visit object / 配列を request・返却値と共有しない', () => {
    const selected = [...placeIds]
    const plan = TravelPlanStore.create({ ...body, place_ids_to_visit: selected })
    selected.pop()
    Reflect.set(
        plan.visits[0]!,
        'place_id',
        unknownPlace
    )
    plan.visits.pop()
    expect(TravelPlanVisitStore.list(plan.id)).toEqual(placeIds)
  })

  it('Create は一回の POST で複数 Visit を保存し、Find / List / Domain / Form で同じ関係を返す', async () => {
    const transport = vi.fn<HttpApiTransport>(async (path, options) => {
      const response = await $fetch.raw(path, { baseURL, ...options, retry: 0 })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    })
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const content = TravelPlanMapper.toDomain(TravelPlanResponseSchema.parse(TravelPlanStore.create({
      ...body,
      place_ids_to_visit: []
    })))
    const created = await repository.create(content, placeIds)
    expect(transport).toHaveBeenCalledOnce()
    expect(transport.mock.calls[0]![1]).toMatchObject({ method: 'POST', body: { place_ids_to_visit: placeIds } })
    expect(created.destinationRegionIds).toEqual(body.destination_region_ids)
    expect(created.visits.map(visit => visit.placeId)).toEqual(placeIds)
    expect(created.visits.every(visit => TravelPlanVisitId.isValid(visit.id))).toBe(true)
    const found = await repository.find(created.id)
    expect(found.destinationRegionIds).toEqual(body.destination_region_ids)
    expect(found.visits.map(({ place: _place, ...visit }) => visit)).toEqual(created.visits)
    expect(found.visits.every(visit => visit.place.regionId === RegionId.Kansai)).toBe(true)
    expect((await repository.list()).find(plan => plan.id === created.id)?.visits).toEqual(created.visits)
    const form = TravelPlanContentForm.fromPlan(created)
    const input = TravelPlanContentForm.toInput(form)
    expect(input.destinationRegionIds).toEqual(body.destination_region_ids)
    expect(input.placeIdsToVisit).toEqual(placeIds)
    form.visits.pop()
    expect(input.placeIdsToVisit).toHaveLength(2)
    expect(created.visits).toHaveLength(2)
  })

  it('個別 DELETE → 全体 PUT → Rename → 個別 POST → 全体 [] 置換は同じ保存値を参照する', async () => {
    const created = TravelPlanStore.create(body)
    const path = `/api/travel-plans/${created.id}`
    await $fetch(`${path}/visits/${created.visits[0]!.id}`, { baseURL, method: 'DELETE' })
    expect(TravelPlanVisitStore.list(created.id)).toEqual([placeIds[1]])
    const replaced = await $fetch(path, {
      baseURL,
      method: 'PUT',
      body:   updateBody({ ...body, plan_title: 'まとめて置換', place_ids_to_visit: [placeIds[0]] })
    })
    expect(replaced).toMatchObject({ title: 'まとめて置換', visits: [{ place_id: placeIds[0] }] })
    expect(TravelPlanVisitStore.list(created.id)).toEqual([placeIds[0]])
    await $fetch(path, { baseURL, method: 'PATCH', body: { plan_title: 'Rename' } })
    expect(TravelPlanVisitStore.list(created.id)).toEqual([placeIds[0]])
    await $fetch(`${path}/visits`, { baseURL, method: 'POST', body: { place_id: placeIds[1] } })
    await expect($fetch(`${path}/visits`, {
      baseURL,
      method: 'POST',
      body:   { place_id: placeIds[1] },
      retry:  0
    })).rejects.toMatchObject({ statusCode: 409 })
    expect((await $fetch(path, { baseURL })).visits).toEqual(TravelPlanStore.findById(created.id)!.visits.map(visit => ({ ...visit, place: PlaceStore.findById(visit.place_id) })))
    const cleared = await $fetch(path, { baseURL, method: 'PUT', body: updateBody({ ...body, place_ids_to_visit: [] }) })
    expect(cleared.visits).toEqual([])
    expect(TravelPlanVisitStore.list(created.id)).toEqual([])
    expect(TravelPlanStore.findById(created.id)).toEqual(cleared)
  })

  it('Find は登録済み Place だけを順序どおり補完し、保存値と非Find応答は変更しない', async () => {
    const plan = TravelPlanStore.create(body)
    const snapshot = TravelPlanStore.findById(plan.id)
    const lookup = vi.spyOn(PlaceStore, 'findById')
    try {
      const found = await $fetch(`/api/travel-plans/${plan.id}`, { baseURL })
      expect(found.visits).toEqual(plan.visits.map(visit => ({ ...visit, place: PlaceStore.findById(visit.place_id) })))
      expect(lookup.mock.calls
          .slice(0, 2)
          .map(([id]) => id)).toEqual(placeIds)
      expect(TravelPlanStore.findById(plan.id)).toEqual(snapshot)
      expect(TravelPlanResponseSchema.parse(plan).visits.every(visit => !Object.hasOwn(visit, 'place'))).toBe(true)
    } finally {
      lookup.mockRestore()
    }
  })

  it('保存済み Place 欠落は Find の500で全体失敗し、safe code / trace と内部 cause を分ける', async () => {
    const plan = TravelPlanStore.create(body)
    const findPlace = PlaceStore.findById
    const lookup = vi.spyOn(PlaceStore, 'findById')
        .mockImplementation(id => id === placeIds[0] ? undefined : findPlace(id))
    try {
      const response = await $fetch.raw(`/api/travel-plans/${plan.id}`, {
        baseURL,
        retry:               0,
        ignoreResponseError: true,
        headers:             { 'x-trace-id': 'missing-place-trace' },
      })
      expect(response.status).toBe(500)
      expect(response._data.data).toEqual({
        code:    'TRAVEL_PLAN_VISIT_PLACE_MISSING',
        message: 'The travel plan details could not be loaded.',
        traceId: 'missing-place-trace',
      })
      expect(JSON.stringify(response._data.data)).not.toContain(placeIds[0])
      expect(vi.mocked(Loggers.error).mock.lastCall?.[0].cause).toEqual(expect.objectContaining({ message: expect.stringContaining(placeIds[0]!) }))
      const repository = new TravelPlanHttpApi(new HttpApiClient(async (path, options) => {
        const response = await $fetch.raw(path, {
          baseURL,
          ...options,
          retry:   0,
          headers: { 'x-trace-id': 'missing-place-trace' },
        })
        return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
      }))
      const failure = await repository
          .find(TravelPlanMapper.toDomain(TravelPlanResponseSchema.parse(plan)).id)
          .catch(error => error)
      expect(failure).toMatchObject({ code: TravelPlanRepositoryErrorCode.Unavailable, cause: expect.any(Error) })
      expect(TravelPlanFindUseCaseError.from(failure)).toMatchObject({
        code:    TravelPlanFindUseCaseErrorCode.Unavailable,
        traceId: 'missing-place-trace',
        cause:   failure,
      })
      expect(TravelPlanStore.findById(plan.id)).toEqual(plan)
    } finally {
      lookup.mockRestore()
    }
  })

  it.each(['POST', 'PUT'] as const)('%s の入力不備・未知 Place は Content / Visits とも全保存値を変えない', async (method) => {
    const plan = TravelPlanStore.create(body)
    const path = method === 'POST' ? '/api/travel-plans' : `/api/travel-plans/${plan.id}`
    for (const [invalid, status] of [
      [{ place_ids_to_visit: undefined }, 422],
      [{ place_ids_to_visit: null }, 422],
      [{ place_ids_to_visit: ['demo'] }, 422],
      [{ place_ids_to_visit: [RegionId.Kansai] }, 422],
      [{ destination_region_ids: [placeIds[0]] }, 422],
      [{ destination_region_ids: [RegionId.Kansai, RegionId.Kansai] }, 422],
      [{ destination_region_ids: ['unknown-region'] }, 422],
      [{ destination_region_ids: [] }, 422],
      [{ place_ids_to_visit: [placeIds[0], placeIds[0]] }, 422],
      [{ place_ids_to_visit: [placeIds[0], unknownPlace] }, 404],
      [{ plan_title: '' }, 422],
      [{ end_date: '2027-04-01' }, 422],
    ] as const) {
      const before = TravelPlanStore.list()
      const response = await $fetch.raw(path, {
        baseURL,
        method,
        body:                method === 'PUT' ? updateBody({ ...body, ...invalid }) : { ...body, ...invalid },
        retry:               0,
        ignoreResponseError: true
      })
      expect(response.status).toBe(status)
      expect(response._data.data.traceId).toBe(response.headers.get('x-trace-id'))
      expect(TravelPlanStore.list()).toEqual(before)
      expect(TravelPlanVisitStore.list(plan.id)).toEqual(placeIds)
    }
  })

  it.each(['create', 'replacePlan'] as const)('%s の保存直前の返却用 clone 失敗でも確定済み値は全て不変', (operation) => {
    const plan = TravelPlanStore.create(body)
    const before = TravelPlanStore.list()
    const clone = structuredClone
    let count = 0
    const spy = vi.spyOn(globalThis, 'structuredClone')
        .mockImplementation(value => {
          if (++count === 2) throw new Error('injected preparation failure')
          return clone(value)
        })
    try {
      // [] なら Place lookup の clone を挟まず、commit の2回目の clone へ故障を注入できる。
      const candidate = { ...body, plan_title: '確定されない変更', place_ids_to_visit: [] }
      expect(() => operation === 'create'
          ? TravelPlanStore.create(candidate)
          : TravelPlanStore.replacePlan(plan.id, updateBody(candidate))).toThrow('injected preparation failure')
    } finally {
      spy.mockRestore()
    }
    expect(TravelPlanStore.list()).toEqual(before)
    expect(TravelPlanVisitStore.list(plan.id)).toEqual(placeIds)
  })

  it('一括 PUT は一回だけ送信し、未知 Place の404を Plan 不在と区別して cause / trace を保つ', async () => {
    const plan = TravelPlanMapper.toDomain(TravelPlanResponseSchema.parse(TravelPlanStore.create(body)))
    const transport = vi.fn<HttpApiTransport>(async (path, options) => {
      const response = await $fetch.raw(path, { baseURL, ...options, retry: 0 })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    })
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const before = TravelPlanStore.findById(plan.id)
    const failure = await repository
        .update(
            plan.id,
            plan,
            [{ placeId: PlaceId.parse(unknownPlace) }]
        )
        .catch(error => error)
    expect(transport).toHaveBeenCalledOnce()
    expect(failure.code).toBe(TravelPlanRepositoryErrorCode.PlaceNotFound)
    const applicationError = TravelPlanUpdateUseCaseError.from(failure)
    expect(applicationError.cause).toBe(failure)
    expect(applicationError.code).toBe(TravelPlanUpdateUseCaseErrorCode.PlaceNotFound)
    expect(UiError.from(applicationError).traceId).toBeDefined()
    expect(TravelPlanStore.findById(plan.id)).toEqual(before)
  })
})

describe('Domain invariant の Application meaning', () => {
  it.each([
    { placeIdsToVisit: [placeIds[0]!, placeIds[0]!] },
    { destinationRegionIds: [RegionId.Kansai, RegionId.Kansai] },
    { destinationRegionIds: [placeIds[0]! as unknown as RegionId] },
    { placeIdsToVisit: [RegionId.Kansai as unknown as PlaceId] },
  ])('Form を迂回した不正な選択 %j を Create / Update UseCase が Repository 呼出し前に拒否する', async (invalid) => {
    const transport = vi.fn<HttpApiTransport>(async (path, options) => {
      const response = await $fetch.raw(path, { baseURL, ...options, retry: 0 })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    })
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    let create!: ReturnType<typeof useTravelPlanCreateUseCase>
    let update!: ReturnType<typeof useTravelPlanUpdateUseCase>
    const app = createSSRApp(defineComponent({
      setup() {
        create = useTravelPlanCreateUseCase()
        update = useTravelPlanUpdateUseCase()
        return () => null
      },
    }))
    registerTravelPlanRepository(
        app,
        {},
        repository
    )
    await renderToString(app)
    const plan = TravelPlanMapper.toDomain(TravelPlanResponseSchema.parse(TravelPlanStore.create(body)))
    const form = TravelPlanContentForm.fromPlan(plan)
    const { placeIdsToVisit, ...content } = { ...TravelPlanContentForm.toInput(form), ...invalid }
    await expect(create.execute({ ...content, placeIdsToVisit }))
        .rejects.toMatchObject({ code: TravelPlanCreateUseCaseErrorCode.InvalidInformation })
    await expect(update.execute(plan.id, { ...content, visits: placeIdsToVisit.map(placeId => ({ placeId })) }))
        .rejects.toMatchObject({ code: TravelPlanUpdateUseCaseErrorCode.InvalidInformation })
    expect(transport).not.toHaveBeenCalled()
  })

  it.each([
    [TravelPlanCreateUseCaseError, TravelPlanCreateUseCaseErrorCode],
    [TravelPlanUpdateUseCaseError, TravelPlanUpdateUseCaseErrorCode],
  ])('重複入力と内部の親不一致を区別し、cause / trace を保持する', (errorType, codes) => {
    const duplicate = Object.assign(new TravelPlanInvariantError(TravelPlanInvariantErrorCode.DuplicateVisit), { traceId: 'invariant-trace' })
    const mismatch = new TravelPlanInvariantError(TravelPlanInvariantErrorCode.VisitParentMismatch)
    const inputFailure = errorType.from(duplicate)
    expect(inputFailure.code).toBe(codes.InvalidInformation)
    expect(inputFailure.cause).toBe(duplicate)
    expect(inputFailure.traceId).toBe('invariant-trace')
    expect(errorType.from(mismatch).code).toBe(codes.Unexpected)
    expect(errorType.from(mismatch).userMessage).not.toContain('A visit must belong to its parent plan.')
    const responseFailure = TravelPlanRepositoryError.from(mismatch)
    expect(responseFailure.code).toBe(TravelPlanRepositoryErrorCode.InvalidResponse)
    expect(errorType.from(responseFailure).code).toBe(codes.Unexpected)
    expect(responseFailure.cause).toBe(mismatch)
  })

  it('重複した response は transport parse 後の Domain 構築で拒否され、入力不備へ誤変換しない', async () => {
    const response = { ...TravelPlanStore.create(body), visits: [{ id: placeIds[0], place_id: placeIds[0] }, { id: placeIds[1], place_id: placeIds[0] }] }
    const repository = new TravelPlanHttpApi(new HttpApiClient(async path => ({
      body: path === '/api/travel-plans'
          ? [response]
          : {
            ...response,
            visits: response.visits.map(visit => ({ ...visit, place: PlaceStore.findById(visit.place_id) })),
          },
      traceId: undefined,
    })))
    await expect(repository.list()).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidResponse })
    const failure = await repository
        .find(TravelPlanMapper.toDomain(TravelPlanResponseSchema.parse(TravelPlanStore.create(body))).id)
        .catch(error => error)
    expect(failure.code).toBe(TravelPlanRepositoryErrorCode.InvalidResponse)
    expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
    expect(failure.cause.cause).toMatchObject({ code: TravelPlanInvariantErrorCode.DuplicateVisit })
    expect(TravelPlanCreateRequestSchema.safeParse({
      ...body,
      place_ids_to_visit: [placeIds[0], placeIds[0]]
    }).success).toBe(false)
  })
})

/** Create fixture を PUT の明示 Visit 候補へ適応する。既存IDの維持は専用回帰で検証する。 */
function updateBody(source: Record<string, unknown>): any {
  const { place_ids_to_visit, ...content } = source
  return { ...content, visits: Array.isArray(place_ids_to_visit) ? place_ids_to_visit.map(place_id => ({ place_id })) : place_ids_to_visit }
}


describe('安定 Visit ID の全体更新と削除', () => {
  it('同じ訪問予定を保持した PUT / PATCH / Find は ID を保ち、削除後同じ場所への再追加は別 ID', async () => {
    const plan = TravelPlanStore.create(body)
    const path = `/api/travel-plans/${plan.id}`
    const before = plan.visits.map(visit => ({ ...visit }))
    expect(new Set(before.map(visit => visit.id)).size).toBe(before.length)
    expect(before.every(visit => TravelPlanVisitId.isValid(visit.id))).toBe(true)
    const { place_ids_to_visit: _places, ...content } = body
    const saved = await $fetch(path, { baseURL, method: 'PUT', body: { ...content, plan_title: 'IDを保持', visits: before } })
    expect(saved.visits).toEqual(before)
    const renamed = await $fetch(path, { baseURL, method: 'PATCH', body: { plan_title: 'IDを保持したRename' } })
    expect(renamed.visits).toEqual(before)
    const found = await $fetch(path, { baseURL })
    expect(found.visits.map(({ place: _place, ...visit }: any) => visit)).toEqual(before)

    await $fetch(`${path}/visits/${before[0]!.id}`, { baseURL, method: 'DELETE' })
    const added = await $fetch(`${path}/visits`, { baseURL, method: 'POST', body: { place_id: before[0]!.place_id } })
    expect(TravelPlanVisitId.isValid(added.id)).toBe(true)
    expect(added.id).not.toBe(before[0]!.id)
    // 古い Delete の再試行は新しい Visit に作用しない。
    await $fetch(`${path}/visits/${before[0]!.id}`, { baseURL, method: 'DELETE' })
    expect(TravelPlanStore.findById(plan.id)!.visits.some(visit => visit.id === added.id)).toBe(true)
  })

  it('他Plan・別Place・削除済みID・重複IDを全体PUTで拒否し、基本情報も部分保存しない', async () => {
    const plan = TravelPlanStore.create(body)
    const other = TravelPlanStore.create(body)
    const { place_ids_to_visit: _places, ...content } = body
    const path = `/api/travel-plans/${plan.id}`
    const removed = plan.visits[0]!
    await $fetch(`${path}/visits/${removed.id}`, { baseURL, method: 'DELETE' })
    const current = TravelPlanStore.findById(plan.id)!
    for (const visits of [
      [other.visits[0]],
      [{ id: current.visits[0]!.id, place_id: removed.place_id }],
      [removed],
      [current.visits[0], { id: current.visits[0]!.id, place_id: removed.place_id }],
    ]) {
      const before = TravelPlanStore.list()
      const response = await $fetch.raw(path, {
        baseURL,
        method:              'PUT',
        retry:               0,
        ignoreResponseError: true,
        body:                { ...content, plan_title: '保存されない変更', visits },
      })
      expect(response.status).toBe(422)
      expect(response._data.data.traceId).toBe(response.headers.get('x-trace-id'))
      expect(TravelPlanStore.list()).toEqual(before)
    }
    // id なしは同じPlaceでも新規。既存Visitへ自動的に紐づけない。
    const recreated = await $fetch(path, { baseURL, method: 'PUT', body: { ...content, visits: [{ place_id: current.visits[0]!.place_id }] } })
    expect(recreated.visits[0].id).not.toBe(current.visits[0]!.id)
  })

  it('Form は既存IDを保持し、削除して同じPlaceを追加し直すと未保存の新規候補になる', () => {
    const source = TravelPlanMapper.toDomain(TravelPlanResponseSchema.parse(TravelPlanStore.create(body)))
    const form = TravelPlanContentForm.fromPlan(source)
    expect(TravelPlanContentForm.toUpdateInput(form).visits).toEqual(source.visits.map(({ id, placeId }) => ({ id, placeId })))
    const removed = form.visits.shift()!
    form.visits.push({ placeId: removed.placeId })
    expect(TravelPlanContentForm.toUpdateInput(form).visits.at(-1)).toEqual({ placeId: removed.placeId })
    expect(source.visits[0]!.id).toBe(removed.id)
  })
})
