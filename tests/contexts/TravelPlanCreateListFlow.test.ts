import { once } from 'node:events'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'

import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'
import listHandler from '../../server/api/travel-plans/index.get'
import createHandler from '../../server/api/travel-plans/index.post'
import findHandler from '../../server/api/travel-plans/[id].get'
import patchHandler from '../../server/api/travel-plans/[id].patch'
import traceMiddleware from '../../server/middleware/TraceId'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanCreateRequestSchema } from '../../server/contexts/TravelPlanner/http/schemas/TravelPlanCreateRequestSchema'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import type { TravelPlanInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanInput'
import { useTravelPlanCreateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase'
import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { TraceId } from '~/support/Tracing/TraceId'
import { Loggers } from '~/support/Logging/Loggers'

const body = {
  plan_title:         '新しい旅行',
  destination_region_ids: [RegionId.Kanto, RegionId.Chubu],
  start_date:         '2027-04-01',
  end_date:           '2027-04-02',
  highlights:         [],
  place_ids_to_visit: []
}
const input: TravelPlanInput = {
  description:     undefined,
  title:           body.plan_title,
  destinationRegionIds: body.destination_region_ids,
  startDate:       body.start_date,
  endDate:         body.end_date,
  highlights:      [],
  placeIdsToVisit: []
}
let server: Server
let baseURL: string
let repository: TravelPlanHttpApi
let createUseCase: ReturnType<typeof useTravelPlanCreateUseCase>
let listUseCase: ReturnType<typeof useTravelPlanListUseCase>

beforeAll(async () => {
  vi.spyOn(Loggers, 'error')
      .mockImplementation(() => undefined)
  const app = createApp()
      .use(traceMiddleware)
      .use(createRouter()
          .get('/api/travel-plans', listHandler)
          .post('/api/travel-plans', createHandler)
          .get('/api/travel-plans/:id', findHandler)
          .patch('/api/travel-plans/:id', patchHandler))
  server = createServer(toNodeListener(app))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('Missing HTTP test address')
  baseURL = `http://127.0.0.1:${address.port}`
  repository = new TravelPlanHttpApi(new HttpApiClient(async (path, options) => {
      const response = await $fetch.raw(path, {
        baseURL,
        retry:   0,
        method:  options.method,
        body:    options.body === undefined ? undefined : JSON.stringify(options.body),
        headers: { 'content-type': 'application/json' },
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    }))
  const appWithDependencies = createSSRApp(defineComponent({
    setup() {
      createUseCase = useTravelPlanCreateUseCase()
      listUseCase = useTravelPlanListUseCase()
      return () => null
    },
  }))
  registerTravelPlanRepository(
      appWithDependencies,
      {},
      repository
  )
  await renderToString(appWithDependencies)
})

afterAll(async () => {
  if (server?.listening) {
    const closed = once(server, 'close')
    server.close()
    await closed
  }
  vi.restoreAllMocks()
})

describe('UUID v7 Create / List の実 HTTP Vertical Slice', () => {
  it.each(['/api/travel-plans%3Fother', '/api/travel-plans/%3Fother'])('不正 raw collection path %s は取得・作成へ alias させない', async (path) => {
    const count = TravelPlanStore.list().length
    await expect($fetch(path, { baseURL, retry: 0 })).rejects.toMatchObject({ statusCode: 400 })
    await expect($fetch(path, { baseURL, method: 'POST', body, retry: 0 })).rejects.toMatchObject({ statusCode: 400 })
    expect(TravelPlanStore.list().length).toBe(count)
  })

  it('固定5件は異なる v7 で、日付 + ID 順・presence variation・defensive copy を持つ', async () => {
    const plans = await listUseCase.execute(undefined)
    expect(plans).toHaveLength(5)
    expect(new Set(plans.map(plan => plan.id))).toEqual(new Set(Object.values(TravelPlanDemoIds)))
    expect(plans.every(plan => TravelPlanId.isValid(plan.id))).toBe(true)
    expect(Object.fromEntries(plans.map(plan => [plan.id, plan.destinationRegionIds]))).toEqual({
      [TravelPlanDemoIds.Naoshima]: [RegionId.Shikoku],
      [TravelPlanDemoIds.Kyoto]:    [RegionId.Kansai],
      [TravelPlanDemoIds.Hokkaido]: [RegionId.Hokkaido],
      [TravelPlanDemoIds.Kanazawa]: [RegionId.Chubu],
      [TravelPlanDemoIds.Okinawa]:  [RegionId.Okinawa],
    })
    expect(plans.every(plan => plan.visits.length === 0)).toBe(true)
    const actualOrder = plans.map(plan => `${plan.startDate}:${plan.id}`)
    expect(actualOrder).toEqual([...actualOrder].sort())
    expect(plans.some(plan => !Object.hasOwn(plan, 'description'))).toBe(true)
    expect(plans.some(plan => Object.hasOwn(plan, 'description') && plan.description === undefined)).toBe(true)
    expect(plans.some(plan => typeof plan.description === 'string')).toBe(true)
    expect(plans.some(plan => plan.highlights.length === 0)).toBe(true)

    const copy = TravelPlanStore.list()[0]!
    copy.highlights.push('外からの変更')
    expect(TravelPlanStore.findById(copy.id)!.highlights).not.toContain('外からの変更')
  })

  it.each([{}, { description: undefined }, { description: '' }, { description: ' ' }, { description: '旅のメモ' }])('Create は初期 description の presence %j と空配列を保ち List / Find / Update に反映する', async (description) => {
    const count = (await repository.list()).length
    const { description: _description, ...fields } = input
    const values: TravelPlanInput = { ...fields, ...description }
    const created = await createUseCase.execute(values)
    expect(TravelPlanId.isValid(created.id)).toBe(true)
    expect(Object.values(TravelPlanDemoIds)).not.toContain(created.id)
    expect(created).not.toHaveProperty('status')
    expect(created.destinationRegionIds).toEqual(body.destination_region_ids)
    expect(Object.hasOwn(created, 'description')).toBe(Object.hasOwn(description, 'description'))
    expect(created.description).toBe(values.description)
    expect(created.highlights).toEqual([])
    expect(await repository.find(created.id)).toEqual(created)
    expect((await repository.list()).length).toBe(count + 1)
    const updated = await repository.rename(created.id, (await repository.find(TravelPlanId.parse(TravelPlanDemoIds.Naoshima))).title)
    expect(updated.destinationRegionIds).toEqual(body.destination_region_ids)
    expect((await repository.list()).find(plan => plan.id === created.id)).toEqual(updated)
  })

  it('同時の POST でも、作成ごとに異なる ID を201で返し保存する', async () => {
    const before = TravelPlanStore.list().length
    const responses = await Promise.all(Array.from({ length: 10 }, () => $fetch.raw<{
      id: string
    }>('/api/travel-plans', { baseURL, method: 'POST', body })))
    expect(responses.every(response => response.status === 201)).toBe(true)
    const ids = responses.map(response => response._data!.id)
    expect(new Set(ids).size).toBe(10)
    expect(ids.every(id => TravelPlanId.isValid(id) && TravelPlanStore.findById(id) !== undefined)).toBe(true)
    expect(TravelPlanStore.list().length).toBe(before + 10)
    const direct = TravelPlanStore.create(TravelPlanCreateRequestSchema.parse(body))
    direct.highlights.push('変更')
    expect(TravelPlanStore.findById(direct.id)!.highlights).toEqual([])
  })

  it.each([
    {}, { ...body, plan_title: '' }, { ...body, plan_title: ' ' }, { ...body, plan_title: '旅'.repeat(81) },
    { ...body, destination_region_ids: [] }, { ...body, start_date: '2027-02-30' },
    { ...body, end_date: undefined }, { ...body, end_date: '' },
    { ...body, start_date: undefined, end_date: null }, { ...body, start_date: '2027-02-30', end_date: null },
    { ...body, start_date: '0000-02-29', end_date: null },
    { ...body, end_date: '2026-01-01' }, { ...body, highlights: null }, { ...body, highlights: [''] },
    { ...body, description: 1 }, { ...body, id: TravelPlanDemoIds.Naoshima }, { ...body, status: 'ready' },
  ])('不正 POST %j は422で拒否し、ID を発行・保存しない', async (invalidBody) => {
    const count = TravelPlanStore.list().length
    await expect($fetch('/api/travel-plans', { baseURL, method: 'POST', body: invalidBody, retry: 0 }))
        .rejects.toMatchObject({ statusCode: 422, data: { data: { code: 'INVALID_TRAVEL_PLAN_CREATE_REQUEST' } } })
    expect(TravelPlanStore.list().length).toBe(count)
  })

  it.each(['demo', TravelPlanDemoIds.Naoshima.toUpperCase(), TravelPlanDemoIds.Naoshima.replace('-708d-', '-408d-')])('API は不正 ID %s を400、有効な未知 ID を404に分ける', async (id) => {
    await expect($fetch(`/api/travel-plans/${id}`, { baseURL, retry: 0 })).rejects.toMatchObject({ statusCode: 400 })
    await expect($fetch('/api/travel-plans/00000000-0000-7000-8000-000000000099', {
      baseURL,
      retry: 0
    })).rejects.toMatchObject({ statusCode: 404 })
  })

  it.each([
    { ...input, title: ' ' }, { ...input, destinationRegionIds: [] },
    { ...input, endDate: '2026-01-01' }, { ...input, highlights: [''] },
    { ...input, startDate: '', endDate: undefined },
  ])('Application 入力 %j の不正は保存せず UseCaseError へ変換する', async (invalidInput) => {
    const count = TravelPlanStore.list().length
    await expect(createUseCase.execute(invalidInput)).rejects.toMatchObject({ name: 'TravelPlanCreateUseCaseError' })
    expect(TravelPlanStore.list().length).toBe(count)
  })
})
