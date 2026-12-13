import { once } from 'node:events'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'
import findHandler from '../../server/api/travel-plans/[id].get'
import patchHandler from '../../server/api/travel-plans/[id].patch'
import putHandler from '../../server/api/travel-plans/[id].put'
import listHandler from '../../server/api/travel-plans/index.get'
import postHandler from '../../server/api/travel-plans/index.post'
import traceMiddleware from '../../server/middleware/TraceId'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { TravelPlanResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { TraceId } from '~/support/Tracing/TraceId'
import { Loggers } from '~/support/Logging/Loggers'

let server: Server
let baseURL: string
const log = vi.spyOn(Loggers, 'error')
    .mockImplementation(() => {})
const path = `/api/travel-plans/${TravelPlanDemoIds.Naoshima}`
const body = {
  plan_title:  '新しい旅',
  destination_region_ids: ['kansai' as const],
  start_date:  '2027-05-01',
  end_date:    '2027-05-03',
  description: '旅のメモ',
  highlights:  ['美術館'],
  visits:      []
}

beforeAll(async () => {
  const router = createRouter()
      .get('/api/travel-plans/:id', findHandler)
      .patch('/api/travel-plans/:id', patchHandler)
      .put('/api/travel-plans/:id', putHandler)
      .get('/api/travel-plans', listHandler)
      .post('/api/travel-plans', postHandler)
  server = createServer(toNodeListener(createApp()
      .use(traceMiddleware)
      .use(router)))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('Missing test server address')
  baseURL = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  if (server?.listening) {
    const closed = once(server, 'close')
    server.close()
    await closed
  }
  log.mockRestore()
})

describe('独立した POST / PUT / PATCH の実 HTTP contract', () => {
  it.each([{}, { description: null }, { description: '説明' }])('POST は %j と空 highlights を受理し、Server が ID を発行する', async (description) => {
    const { description: _description, visits: _visits, ...content } = body
    const result = await $fetch.raw('/api/travel-plans', {
      baseURL,
      method: 'POST',
      body:   { ...content, ...description, highlights: [], place_ids_to_visit: [] }
    })
    expect(result.status).toBe(201)
    const created = TravelPlanResponseSchema.parse(result._data)
    expect(created).not.toHaveProperty('status')
    expect(created.id).not.toBe(TravelPlanDemoIds.Naoshima)
    expect(Object.hasOwn(created, 'description')).toBe(Object.hasOwn(description, 'description'))
    expect(created.highlights).toEqual([])
    expect(TravelPlanStore.findById(created.id)).toEqual(created)
  })

  it('帰着日未定を作成し、全置換で確定と消去を往復して再取得できる', async () => {
    const repository = new TravelPlanHttpApi(new HttpApiClient(async (url, options) => {
      const response = await $fetch.raw(url, {
        baseURL,
        method: options.method,
        body:   options.body,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    }))
    const content: TravelPlanContent = {
      title:                TravelPlanTitle.parse('帰着日を決めていない旅'),
      destinationRegionIds: ['kansai'],
      startDate:            '2028-02-29',
      endDate:              undefined,
      highlights:           [],
    }
    const created = await repository.create(content, [])
    const planPath = '/api/travel-plans/' + created.id
    expect(created).toHaveProperty('endDate', undefined)
    expect(await $fetch(planPath, { baseURL })).toHaveProperty('end_date', null)

    const dated = await repository.update(created.id, { ...content, endDate: '2028-02-29' }, [])
    expect(dated.endDate).toBe('2028-02-29')
    expect((await repository.find(created.id)).endDate).toBe('2028-02-29')

    const cleared = await repository.update(created.id, content, [])
    expect(cleared).toHaveProperty('endDate', undefined)
    expect(TravelPlanStore.findById(created.id)).toHaveProperty('end_date', null)
    const renamed = await repository.rename(created.id, TravelPlanTitle.parse('予定を変更した旅'))
    expect(renamed).toHaveProperty('endDate', undefined)
    expect(await $fetch(planPath, { baseURL })).toHaveProperty('end_date', null)
    expect(await repository.find(created.id)).toEqual(renamed)
    expect((await repository.list()).find(plan => plan.id === created.id)).toEqual(renamed)
  })

  it.each([null, '置換後の説明'])('PUT は全 Content と description %j を置換し ID を維持する', async (description) => {
    const before = TravelPlanStore.findById(TravelPlanDemoIds.Naoshima)!
    const count = TravelPlanStore.list().length
    const result = await $fetch(path, { baseURL, method: 'PUT', body: { ...body, description, highlights: [] } })
    const updated = TravelPlanResponseSchema.parse(result)
    const { plan_title, visits, ...content } = body
    expect(updated).toEqual({
      ...content,
      title:      plan_title,
      description,
      highlights: [],
      id:         before.id,
      visits:     []
    })
    expect(Object.hasOwn(updated, 'description')).toBe(true)
    expect(TravelPlanStore.list()).toHaveLength(count)
    expect(await $fetch(path, { baseURL })).toEqual(updated)
  })

  it.each(['plan_title', 'destination_region_ids', 'start_date', 'end_date', 'description', 'highlights', 'visits'])('PUT の %s 省略は422で保存値を変えない', async (field) => {
    const snapshot = TravelPlanStore.list()
    const invalid = { ...body } as Record<string, unknown>
    delete invalid[field]
    await expect($fetch(path, { baseURL, method: 'PUT', body: invalid, retry: 0 }))
        .rejects.toMatchObject({ statusCode: 422, data: { data: { code: 'INVALID_TRAVEL_PLAN_UPDATE_REQUEST' } } })
    expect(TravelPlanStore.list()).toEqual(snapshot)
  })

  it.each([{}, { description: undefined }, { description: '置換後の説明' }])('Repository の全値更新 %j は旧説明を保持せず、Mapper / HTTP / Store を通して置換する', async (description) => {
    await $fetch(path, { baseURL, method: 'PUT', body: { ...body, description: '更新前の説明' } })
    const before = TravelPlanStore.findById(TravelPlanDemoIds.Naoshima)!
    let requestBody: unknown
    const repository = new TravelPlanHttpApi(new HttpApiClient(async (url, options) => {
      requestBody = options.body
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
    const content: TravelPlanContent = {
      title:       TravelPlanTitle.parse('全値更新した旅'),
      destinationRegionIds: ['shikoku'],
      startDate:   '2027-06-01',
      endDate:     '2027-06-03',
      highlights:  [],
      ...description,
    }

    const updated = await repository.update(
        TravelPlanId.parse(before.id),
        content,
        []
    )
    expect(before.description).toBe('更新前の説明')
    expect(requestBody).toHaveProperty('description', content.description ?? null)
    expect(updated).toEqual({
      ...content,
      description: content.description,
      id:          before.id,
      visits:      []
    })
    expect(TravelPlanStore.findById(before.id)!.description).toBe(content.description ?? null)
    expect(await $fetch(path, { baseURL })).toMatchObject({ description: content.description ?? null })
  })

  it.each([
    { plan_title: '' }, { plan_title: '旅'.repeat(81) }, { destination_region_ids: [] },
    { start_date: '2027-02-30' }, { end_date: '2027-04-01' }, { end_date: '' },
    { start_date: '0000-02-29', end_date: null },
    { description: 1 }, { highlights: null }, { highlights: [''] },
    { id: TravelPlanDemoIds.Kyoto }, { status: 'confirmed' }, { extra: true },
  ])('PUT の不正 Content %j は保存せず trace 付き422を返す', async (invalid) => {
    const snapshot = TravelPlanStore.list()
    const failure = await $fetch(path, {
      baseURL,
      method: 'PUT',
      body:   { ...body, ...invalid },
      retry:  0
    }).catch(error => error)
    expect(failure.statusCode).toBe(422)
    expect(failure.data.data.traceId).toBe(failure.response.headers.get('x-trace-id'))
    expect(failure.data.data).not.toHaveProperty('stack')
    expect(log.mock.lastCall?.[0].message).toContain('[TravelPlanner/TravelPlan]')
    expect(log.mock.lastCall?.[0].cause).toBeInstanceOf(Error)
    expect(TravelPlanStore.list()).toEqual(snapshot)
  })

  it('正形式 unknown ID の PUT は404 / no upsert、不正 ID は400、Map は不変', async () => {
    const snapshot = TravelPlanStore.list()
    await expect($fetch('/api/travel-plans/00000000-0000-7000-8000-000000000099', {
      baseURL,
      method: 'PUT',
      body,
      retry:  0
    }))
        .rejects.toMatchObject({ statusCode: 404 })
    await expect($fetch('/api/travel-plans/demo', { baseURL, method: 'PUT', body, retry: 0 }))
        .rejects.toMatchObject({ statusCode: 400 })
    expect(TravelPlanStore.list()).toEqual(snapshot)
  })

  it.each(['%3Fother', '%253Fother', '%2Fother', '%ZZ'])('PUT の raw ID suffix %s は既存プランを誤更新しない', async (suffix) => {
    const snapshot = TravelPlanStore.list()
    await expect($fetch(path + suffix, {
      baseURL,
      method: 'PUT',
      body,
      retry:  0
    })).rejects.toMatchObject({ statusCode: 400 })
    expect(TravelPlanStore.list()).toEqual(snapshot)
  })

  it('PATCH は title だけを正規化し、description を含む他の Content を維持する', async () => {
    const before = TravelPlanStore.findById(TravelPlanDemoIds.Naoshima)!
    const renamed = await $fetch(path, { baseURL, method: 'PATCH', body: { plan_title: '  Rename  ' } })
    expect(TravelPlanResponseSchema.parse(renamed)).toEqual({ ...before, title: 'Rename' })
  })

  it('Store の全 Content 置換は request / response と保存配列を共有しない', () => {
    const request = { ...body, destination_region_ids: [...body.destination_region_ids], highlights: ['保存値'] }
    const updated = TravelPlanStore.replacePlan(TravelPlanDemoIds.Naoshima, request)!
    request.highlights.push('request の後続変更')
    updated.highlights.push('response の後続変更')
    request.destination_region_ids.pop()
    updated.destination_region_ids.pop()
    expect(TravelPlanStore.findById(TravelPlanDemoIds.Naoshima)!.destination_region_ids).toEqual(body.destination_region_ids)
    expect(TravelPlanStore.findById(TravelPlanDemoIds.Naoshima)!.highlights).toEqual(['保存値'])
  })

  it.each([body, { plan_title: '旅', description: null }, {
    plan_title: '旅',
    id:         TravelPlanDemoIds.Naoshima
  }])('PATCH は旧 Full Edit / 余分な field %j を拒否する', async (invalid) => {
    const snapshot = TravelPlanStore.list()
    await expect($fetch(path, {
      baseURL,
      method: 'PATCH',
      body:   invalid,
      retry:  0
    })).rejects.toMatchObject({ statusCode: 422 })
    expect(TravelPlanStore.list()).toEqual(snapshot)
  })
})
