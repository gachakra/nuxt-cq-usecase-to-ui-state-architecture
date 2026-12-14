import { once } from 'node:events'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { v7 } from 'uuid'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import type { PublicRuntimeConfig } from 'nuxt/schema'

import overviewHandler from '../../server/api/travel-plans/[id]/budget.get'
import limitFindHandler from '../../server/api/travel-plans/[id]/budget/limit.get'
import limitSetHandler from '../../server/api/travel-plans/[id]/budget/limit.put'
import estimateListHandler from '../../server/api/travel-plans/[id]/cost-estimates.get'
import estimateCreateHandler from '../../server/api/travel-plans/[id]/cost-estimates.post'
import estimateUpdateHandler from '../../server/api/cost-estimates/[id].patch'
import estimateRemoveHandler from '../../server/api/cost-estimates/[id].delete'
import traceMiddleware from '../../server/middleware/TraceId'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanVisitStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanVisitStore'
import { PlaceStore } from '../../server/contexts/TravelPlanner/persistence/PlaceStore'
import { BudgetOverviewProjection } from '../../server/contexts/TravelPlanner/persistence/BudgetOverviewProjection'
import { Money } from '~/contexts/TravelPlanner/shared/domain/Money'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { CostEstimateHttpApi } from '~/contexts/TravelPlanner/kernel/CostEstimate/infrastructure/repositories/CostEstimateHttpApi'
import { CostEstimateRepositoryError, CostEstimateRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/CostEstimate/infrastructure/errors/CostEstimateRepositoryError'
import { CostEstimateMapper } from '~/contexts/TravelPlanner/kernel/CostEstimate/infrastructure/mappers/CostEstimateMapper'
import { BudgetHttpApi } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/BudgetHttpApi'
import { BudgetQueryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetQueryError'
import { BudgetSettingRepositoryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetSettingRepositoryError'
import { BudgetPortErrorCode } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetPortErrorCode'
import { registerBudgetQuery } from '~/contexts/TravelPlanner/capabilities/Budgeting/providers/budgetQuery'
import { registerBudgetSettingRepository } from '~/contexts/TravelPlanner/capabilities/Budgeting/providers/budgetSettingRepository'
import { registerCostEstimateRepository } from '~/contexts/TravelPlanner/kernel/CostEstimate/providers/costEstimateRepository'
import { useBudgetOverviewFindUseCase } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/useBudgetOverviewFindUseCase'
import { useBudgetLimitSetUseCase } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/useBudgetLimitSetUseCase'
import { useCostEstimateCreateUseCase } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateCreateUseCase'
import { useCostEstimateUpdateUseCase } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateUpdateUseCase'
import { useCostEstimateRemoveUseCase } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateRemoveUseCase'
import { BudgetOverviewFindUseCaseError } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/errors/BudgetOverviewFindUseCaseError'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { TraceId } from '~/support/Tracing/TraceId'
import { Loggers } from '~/support/Logging/Loggers'
import { UiError } from '~/framework/error/UiError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'

let server: Server
let baseURL: string
const log = vi.spyOn(Loggers, 'error').mockImplementation(() => {})
const placeId = PlaceStore.list()[0]!.id
const money = (value: number) => ({ value, currency: 'JPY' as const })
const createPlan = (endDate: string | null = '2027-01-03') => TravelPlanStore.create({
  plan_title:         'HTTP budget',
  destination_region_ids: ['kansai' as const],
  start_date:         '2027-01-01',
  end_date:           endDate,
  highlights:         [],
  place_ids_to_visit: [placeId],
})
const budgetPath = (id: string) => `/api/travel-plans/${id}/budget`
const estimatePath = (id: string) => `/api/travel-plans/${id}/cost-estimates`

beforeAll(async () => {
  const router = createRouter()
      .get('/api/travel-plans/:id/budget', overviewHandler)
      .get('/api/travel-plans/:id/budget/limit', limitFindHandler)
      .put('/api/travel-plans/:id/budget/limit', limitSetHandler)
      .get('/api/travel-plans/:id/cost-estimates', estimateListHandler)
      .post('/api/travel-plans/:id/cost-estimates', estimateCreateHandler)
      .patch('/api/cost-estimates/:id', estimateUpdateHandler)
      .delete('/api/cost-estimates/:id', estimateRemoveHandler)
  server = createServer(toNodeListener(createApp().use(traceMiddleware).use(router)))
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

function resolveUseCases() {
  const client = new HttpApiClient(async (request, options) => {
    const response = await $fetch.raw(request, { baseURL, ...options })
    return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
  })
  const app = createSSRApp({ render: () => null })
  const config = {} as PublicRuntimeConfig
  registerCostEstimateRepository(
      app,
      config,
      new CostEstimateHttpApi(client)
  )
  const budgetHttpApi = new BudgetHttpApi(client)
  registerBudgetSettingRepository(
      app,
      config,
      budgetHttpApi
  )
  registerBudgetQuery(
      app,
      config,
      budgetHttpApi
  )
  return app.runWithContext(() => ({
    create:     useCostEstimateCreateUseCase(),
    update:     useCostEstimateUpdateUseCase(),
    remove:     useCostEstimateRemoveUseCase(),
    limit:      useBudgetLimitSetUseCase(),
    find:       useBudgetOverviewFindUseCase(),
    secondFind: useBudgetOverviewFindUseCase(),
  }))
}

async function requestFailure(path: string, options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {}) {
  return await $fetch(path, { baseURL, ...options }).catch(error => error)
}

describe('Budgeting / CostEstimate real HTTP vertical slice', () => {
  it('予算概要の nested Plan でも帰着日未定を保持し、期間の分類は応答に含めない', async () => {
    const plan = createPlan(null)
    const response = await $fetch<{ plan: unknown }>(budgetPath(plan.id), { baseURL })
    expect(response.plan).toHaveProperty('end_date', null)
    expect(response.plan).not.toHaveProperty('status')
    const overview = await resolveUseCases().find.execute(TravelPlanId.parse(plan.id))
    expect(overview.plan).toHaveProperty('endDate', undefined)
    expect(overview.plan).not.toHaveProperty('status')
  })

  it('全UseCaseと両PortのHTTP adapterを通して作成・更新・解除・削除と複合取得を実行する', async () => {
    const plan = createPlan()
    const planId = TravelPlanId.parse(plan.id)
    const useCases = resolveUseCases()
    expect(useCases.find).not.toBe(useCases.secondFind)
    const created = await useCases.create.execute({ planId, name: '  航空券 ', amount: Money.create(5000) })
    const related = await useCases.create.execute({ planId, name: '入場料', amount: Money.create(1200), visitId: TravelPlanVisitId.parse(plan.visits[0]!.id) })
    expect(created.name).toBe('航空券')
    expect(related.visit?.placeId).toBe(placeId)
    await useCases.limit.execute(planId, Money.create(6000))
    const overview = await useCases.find.execute(planId)
    expect(overview.estimatedTotal).toEqual(Money.create(6200))
    expect(overview.remaining).toEqual({ amount: -200, currency: 'JPY' })
    expect(overview.isOverBudget).toBe(true)
    expect(overview.plan.destinationRegionIds).toEqual(plan.destination_region_ids)
    expect(overview.plan.visits[0]!.place.name).toBe(PlaceStore.findById(placeId)!.name)
    expect(overview.plan.visits[0]!.place.regionId).toBe(PlaceStore.findById(placeId)!.region_id)
    expect(JSON.parse(JSON.stringify(overview))).toEqual(overview)
    TravelPlanVisitStore.remove(plan.id, plan.visits[0]!.id)
    const historicalPlace = (await useCases.find.execute(planId)).historicalPlaces.find(place => place.id === placeId)
    expect(historicalPlace?.regionId).toBe(PlaceStore.findById(placeId)!.region_id)
    const updated = await useCases.update.execute(related.id, { amount: Money.create(1500) })
    expect(updated.visit?.id).toBe(plan.visits[0]!.id)
    const detached = await useCases.update.execute(related.id, { visitId: undefined })
    expect(detached.visit).toBeUndefined()
    await useCases.limit.execute(planId, undefined)
    expect((await useCases.find.execute(planId)).remaining).toBeUndefined()
    await useCases.remove.execute(created.id)
    await useCases.remove.execute(related.id)
    expect((await useCases.find.execute(planId)).estimatedTotal).toEqual(Money.create(0))
  })
  it('POSTは201、DELETEは204、不存在の見積は404', async () => {
    const plan = createPlan()
    const response = await $fetch.raw(estimatePath(plan.id), { baseURL, method: 'POST', body: { name: '料金', amount: money(0) } })
    expect(response.status).toBe(201)
    const created = response._data as { id: string }
    expect((await $fetch.raw(`/api/cost-estimates/${created.id}`, { baseURL, method: 'DELETE' })).status).toBe(204)
    expect((await requestFailure(`/api/cost-estimates/${created.id}`, { method: 'DELETE' })).statusCode).toBe(404)
    expect((await requestFailure(`/api/cost-estimates/${created.id}`, { method: 'PATCH', body: { name: 'unknown' } })).statusCode).toBe(404)
  })
  it.each([
    { name: '', amount: money(1) }, { name: 'a'.repeat(121), amount: money(1) },
    { name: 'a', amount: money(-1) }, { name: 'a', amount: money(0.5) },
    { name: 'a', amount: money(Number.MAX_SAFE_INTEGER + 1) },
    { name: 'a', amount: { value: 1, currency: 'USD' } },
    { name: 'a', amount: money(1), plan_id: v7() },
  ])('無効な新規入力 %j は422で保存しない', async body => {
    const plan = createPlan()
    const error = await requestFailure(estimatePath(plan.id), { method: 'POST', body })
    expect(error.statusCode).toBe(422)
    expect(await $fetch(estimatePath(plan.id), { baseURL })).toEqual([])
  })
  it('別PlanのVisitまたは不明Visitを422、Plan不在を404として返す', async () => {
    const plan = createPlan()
    const other = createPlan()
    for (const visitId of [v7(), other.visits[0]!.id]) {
      expect((await requestFailure(estimatePath(plan.id), { method: 'POST', body: { name: 'a', amount: money(1), visit_id: visitId } })).statusCode).toBe(422)
    }
    expect((await requestFailure(budgetPath(v7()))).statusCode).toBe(404)
    expect((await requestFailure(estimatePath(v7()), { method: 'POST', body: { name: 'a', amount: money(1) } })).statusCode).toBe(404)
  })
  it('PATCHは空・未知fieldを拒否し、許可fieldだけ変更する', async () => {
    const plan = createPlan()
    const useCases = resolveUseCases()
    const estimate = await useCases.create.execute({ planId: TravelPlanId.parse(plan.id), name: 'before', amount: Money.create(8) })
    for (const body of [{}, { plan_id: v7() }, { id: v7() }, { amount: money(-1) }]) {
      expect((await requestFailure(`/api/cost-estimates/${estimate.id}`, { method: 'PATCH', body })).statusCode).toBe(422)
    }
    const updated = await useCases.update.execute(estimate.id, { name: 'after' })
    expect(updated).toEqual({ ...estimate, name: 'after' })
  })
  it('limitはrequired nullableで設定・0円・解除し、省略は422にする', async () => {
    const plan = createPlan()
    const path = `${budgetPath(plan.id)}/limit`
    expect(await $fetch(path, { baseURL })).toEqual({ plan_id: plan.id, limit: null })
    expect((await requestFailure(path, { method: 'PUT', body: {} })).statusCode).toBe(422)
    expect(await $fetch(path, { baseURL, method: 'PUT', body: { limit: money(0) } })).toEqual({ plan_id: plan.id, limit: money(0) })
    expect(await $fetch(path, { baseURL, method: 'PUT', body: { limit: null } })).toEqual({ plan_id: plan.id, limit: null })
  })
  it.each(['bad-id', '01A16700-0000-7000-8000-000000000001', '01a16700-0000-4000-8000-000000000001'])('canonical UUID v7以外 %s を400で拒否する', async id => {
    expect((await requestFailure(budgetPath(id))).statusCode).toBe(400)
    expect((await requestFailure(`/api/cost-estimates/${id}`, { method: 'DELETE' })).statusCode).toBe(400)
  })
  it('encoded query / pathをIDとして切り落とさず、正しいPlanの値へ誤到達しない', async () => {
    const plan = createPlan()
    for (const suffix of ['%3Fignored', '%252Fextra', '%23fragment']) {
      const error = await requestFailure(`/api/travel-plans/${plan.id}${suffix}/budget`)
      expect([400, 404]).toContain(error.statusCode)
    }
    expect((await $fetch(budgetPath(plan.id), { baseURL }) as { plan: { id: string } }).plan.id).toBe(plan.id)
  })
  it('Error trace/causeはUseCaseまで保持し、UiErrorとhydration payloadへ安全な情報だけを渡す', async () => {
    const useCases = resolveUseCases()
    const failure = await useCases.find.execute(TravelPlanId.parse(v7())).catch(error => error)
    expect(failure).toBeInstanceOf(BudgetOverviewFindUseCaseError)
    expect(failure.cause).toBeInstanceOf(BudgetQueryError)
    expect(failure.traceId).toEqual(expect.any(String))
    const ui = UiError.from(failure)
    expect(ui.userMessage).toContain('見つかりません')
    const payload = UseCaseErrorPayload.from(failure)
    expect(payload).not.toHaveProperty('cause')
    expect(payload).not.toHaveProperty('stack')
    expect(JSON.stringify(payload)).not.toContain('BudgetOverviewFind failed')
  })
  it('active Place欠落は安全な500とtrace、過去Place欠落は成功snapshotにする', async () => {
    const plan = createPlan()
    const lookup = vi.spyOn(PlaceStore, 'findById').mockReturnValue(undefined)
    try {
      const failure = await requestFailure(budgetPath(plan.id))
      expect(failure.statusCode).toBe(500)
      expect(failure.data.data.code).toBe('BUDGET_INCONSISTENT')
      expect(failure.data.data.traceId).toEqual(expect.any(String))
      expect(JSON.stringify(failure.data)).not.toContain('active visit references')
    }
    finally { lookup.mockRestore() }
  })
})

describe('Client DTO / Mapper / Port boundary', () => {
  it('own visitId undefinedだけを明示nullへ変換し、省略と区別する', () => {
    expect(CostEstimateMapper.toUpdateRequest({ name: 'a' })).toEqual({ name: 'a' })
    expect(CostEstimateMapper.toUpdateRequest({ visitId: undefined })).toEqual({ visit_id: null })
  })
  it('不正response DTOをPort固有Errorへ閉じ込める', async () => {
    const repository = new CostEstimateHttpApi(new HttpApiClient(async () => ({ body: [{ id: 'invalid' }], traceId: undefined })))
    const failure = await repository.list(TravelPlanId.parse(v7())).catch(error => error)
    expect(failure).toBeInstanceOf(CostEstimateRepositoryError)
    expect(failure.code).toBe(CostEstimateRepositoryErrorCode.InvalidResponse)
    expect(failure.cause).toBeInstanceOf(Error)
  })
  it('共有 HTTP Adapter は Repository / Query ごとに異なる Error を公開する', async () => {
    const planId = TravelPlanId.parse(v7())
    const budgetHttpApi = new BudgetHttpApi(new HttpApiClient(async () => ({ body: { plan_id: 'invalid', limit: null }, traceId: undefined })))

    const repositoryFailure = await budgetHttpApi.find(planId).catch(error => error)
    expect(repositoryFailure).toBeInstanceOf(BudgetSettingRepositoryError)
    expect(repositoryFailure.code).toBe(BudgetPortErrorCode.InvalidResponse)

    const queryFailure = await budgetHttpApi.findOverview(planId).catch(error => error)
    expect(queryFailure).toBeInstanceOf(BudgetQueryError)
    expect(queryFailure.code).toBe(BudgetPortErrorCode.InvalidResponse)
  })
  it('集計値・Plan identityが矛盾する成功HTTP responseを受理しない', async () => {
    const plan = createPlan()
    const snapshot = BudgetOverviewProjection.find(plan.id)
    const malformed = { ...snapshot, estimated_total: money(1) }
    const traceId = TraceId.parse('budget-mapping-response')
    const query = new BudgetHttpApi(new HttpApiClient(async () => ({ body: malformed, traceId })))
    const failure = await query.findOverview(TravelPlanId.parse(plan.id)).catch(error => error)
    expect(failure).toBeInstanceOf(BudgetQueryError)
    expect(failure.code).toBe(BudgetPortErrorCode.InvalidResponse)
    expect(failure.traceId).toBe(traceId)
    expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
    expect(failure.cause.cause).toMatchObject({ code: 'inconsistent-budget-response' })
    const wrongPlan = new BudgetHttpApi(new HttpApiClient(async () => ({ body: snapshot, traceId })))
    const mismatch = await wrongPlan.findOverview(TravelPlanId.parse(v7())).catch(error => error)
    expect(mismatch).toBeInstanceOf(BudgetQueryError)
    expect(mismatch).toMatchObject({ code: BudgetPortErrorCode.InvalidResponse, traceId })
    expect(mismatch.cause).toBeInstanceOf(ApiResponseMappingError)
    expect(mismatch.cause.cause).toMatchObject({ code: 'inconsistent-budget-response' })
  })

  it('CostEstimate の List / Create / Update response identity 不一致も同一応答の trace を保持する', async () => {
    const planId = TravelPlanId.parse(v7())
    const otherPlanId = TravelPlanId.parse(v7())
    const estimateId = CostEstimateId.parse(v7())
    const response = {
      id:      CostEstimateId.parse(v7()),
      plan_id: otherPlanId,
      name:    '移動費',
      amount:  money(100),
      visit:   null,
    }
    const traceId = TraceId.parse('estimate-identity-mapping')
    const listApi = new CostEstimateHttpApi(new HttpApiClient(async () => ({ body: [response], traceId })))
    const writeApi = new CostEstimateHttpApi(new HttpApiClient(async () => ({ body: response, traceId })))

    for (const execute of [
      () => listApi.list(planId),
      () => writeApi.create({ planId, name: '移動費', amount: Money.create(100) }),
      () => writeApi.update(estimateId, { name: '移動費' }),
    ]) {
      const failure = await execute().catch(error => error)
      expect(failure).toBeInstanceOf(CostEstimateRepositoryError)
      expect(failure).toMatchObject({ code: CostEstimateRepositoryErrorCode.InvalidResponse, traceId })
      expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
      expect(failure.cause.cause).toMatchObject({ code: 'inconsistent-estimate-response' })
    }
  })

  it('BudgetSetting の Find / SetLimit response identity 不一致は ReadPort と混同しない', async () => {
    const planId = TravelPlanId.parse(v7())
    const traceId = TraceId.parse('budget-setting-identity')
    const response = { plan_id: TravelPlanId.parse(v7()), limit: null }
    const api = new BudgetHttpApi(new HttpApiClient(async () => ({ body: response, traceId })))

    for (const execute of [() => api.find(planId), () => api.setLimit(planId, undefined)]) {
      const failure = await execute().catch(error => error)
      expect(failure).toBeInstanceOf(BudgetSettingRepositoryError)
      expect(failure).toMatchObject({ code: BudgetPortErrorCode.InvalidResponse, traceId })
      expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
      expect(failure.cause.cause).toMatchObject({ code: 'inconsistent-budget-setting-response' })
    }
  })
})
