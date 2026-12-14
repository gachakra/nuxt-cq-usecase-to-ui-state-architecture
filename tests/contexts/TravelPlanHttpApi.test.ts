import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { TravelPlanResponseSchema as ServerTravelPlanResponseSchema } from '../../server/contexts/TravelPlanner/http/schemas/TravelPlanResponseSchema'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { TravelPlanRepositoryError, TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanRenameRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { TravelPlanFindResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanFindResponseSchema'
import { TravelPlanResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { TraceId } from '~/support/Tracing/TraceId'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

const response = {
  destination_region_ids: ['shikoku' as const],
  end_date:    '2026-10-14',
  highlights:  ['美術館'],
  visits:      [],
  id:          '01a162e1-5b04-708d-b034-8f69ae651789',
  start_date:  '2026-10-11',
  title:       '秋の旅',
}
const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')

describe('TravelPlanHttpApi', () => {
  it.each([
    [{ start_date: '0000-02-29', end_date: null }, false],
    [{ end_date: '0000-02-29' }, false],
    [{ start_date: '0001-01-01', end_date: '9999-12-31' }, true],
  ] as const)('Client と Server の Plan 応答が同じ暦日の範囲を扱う %j', (dates, accepted) => {
    const candidate = { ...response, ...dates }
    expect(TravelPlanResponseSchema.safeParse(candidate).success).toBe(accepted)
    expect(ServerTravelPlanResponseSchema.safeParse(candidate).success).toBe(accepted)
  })

  it('List は全要素を Domain へ写し、Server の順序と空配列を保持する', async () => {
    const transport = vi.fn(async () => ({ body: [response], traceId: undefined }))
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    expect((await repository.list()).map(plan => plan.id)).toEqual([planId])
    expect(transport).toHaveBeenCalledWith('/api/travel-plans', { method: HttpMethod.Get })
    transport.mockResolvedValueOnce({ body: [], traceId: undefined })
    expect(await repository.list()).toEqual([])
  })

  it.each([response, [response, { ...response, id: 'demo' }], [response, {
    ...response,
    highlights: null
  }]])('List の不正 response を丸ごと拒否する', async (invalidResponse) => {
    const repository = new TravelPlanHttpApi(new HttpApiClient(async () => ({ body: invalidResponse, traceId: undefined })))
    await expect(repository.list()).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidResponse })
  })

  it('Create は ID / status を含めず DTO を送り、発行済み ID を返す', async () => {
    const transport = vi.fn(async () => ({ body: response, traceId: undefined }))
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const created = await repository.create({
      title:       TravelPlanTitle.parse('新しい旅'),
      destinationRegionIds: ['kansai'],
      startDate:   '2027-05-01',
      endDate:     '2027-05-02',
      description: undefined,
      highlights:  [],
    }, [])
    expect(created.id).toBe(planId)
    expect(transport).toHaveBeenCalledWith('/api/travel-plans', {
      method: HttpMethod.Post,
      body:   {
        plan_title:         '新しい旅',
        destination_region_ids: ['kansai'],
        start_date:         '2027-05-01',
        end_date:           '2027-05-02',
        description:        null,
        highlights:         [],
        place_ids_to_visit: []
      },
    })
  })

  it('Create の不正な日付順は送信前に拒否する', async () => {
    const transport = vi.fn(async () => ({ body: response, traceId: undefined }))
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    await expect(repository.create({
      title:       TravelPlanTitle.parse('旅'),
      destinationRegionIds: ['kansai'],
      startDate:   '2027-05-02',
      endDate:     '2027-05-01',
      highlights:  [],
    }, [])).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidRequest })
    expect(transport).not.toHaveBeenCalled()
  })

  it('Create / PUT の重複した行き先は Client DTO 検証でも送信前に拒否する', async () => {
    const transport = vi.fn(async () => ({ body: response, traceId: undefined }))
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const plan = {
      title:                TravelPlanTitle.parse('旅'),
      destinationRegionIds: ['kansai', 'kansai'] as const,
      startDate:            '2027-05-01',
      endDate:              '2027-05-02',
      highlights:           [],
    }
    await expect(repository.create(plan, [])).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidRequest })
    await expect(repository.update(planId, plan, [])).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidRequest })
    expect(transport).not.toHaveBeenCalled()
  })

  it.each(['01a162e1-5b04-708d-b034-8f69ae651789', '01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af'])('valid ID %s を各 HTTP operation で保持する', async (rawId) => {
    const transport = vi.fn(async (_path: string) => ({ body: { ...response, id: rawId }, traceId: undefined }))
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const id = TravelPlanId.parse(rawId)
    const plan = await repository.find(id)
    await repository.rename(id, plan.title)
    await repository.update(
        id,
        plan,
        []
    )

    expect(transport).toHaveBeenCalledTimes(3)
    for (const [path] of transport.mock.calls) {
      expect(path).toBe(`/api/travel-plans/${rawId}`)
    }
  })

  it('TravelPlanRepository として find の endpoint、method、response schema を選ぶ', async () => {
    const client = new HttpApiClient(async () => ({ body: response, traceId: undefined }))
    const request = vi.spyOn(client, 'request')
    const repository: TravelPlanRepository = new TravelPlanHttpApi(client)

    const plan = await repository.find(planId)

    expect(request).toHaveBeenCalledWith('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      method:         HttpMethod.Get,
      responseSchema: TravelPlanFindResponseSchema,
    })
    expect(plan.id).toBe(planId)
    expect(plan.title).toBe(TravelPlanTitle.parse(response.title))
  })

  it('rename の Domain input を request candidate へ写し、両 schema を指定する', async () => {
    const transport = vi.fn(async () => ({ body: response, traceId: undefined }))
    const client = new HttpApiClient(transport)
    const request = vi.spyOn(client, 'request')
    const repository = new TravelPlanHttpApi(client)
    const title = TravelPlanTitle.parse('新しい旅')

    const plan = await repository.rename(planId, title)

    expect(request).toHaveBeenCalledWith('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      body:           { plan_title: '新しい旅' },
      method:         HttpMethod.Patch,
      requestSchema:  TravelPlanRenameRequestSchema,
      responseSchema: TravelPlanResponseSchema,
    })
    expect(transport).toHaveBeenCalledWith('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      body:   { plan_title: '新しい旅' },
      method: HttpMethod.Patch,
    })
    expect(plan.id).toBe(planId)
  })

  it.each([
    [new HttpApiError(new Error('not found'), HttpStatus.NotFound), TravelPlanRepositoryErrorCode.NotFound],
    [new HttpApiError(new Error('conflict'), HttpStatus.Conflict), TravelPlanRepositoryErrorCode.Conflict],
    [new HttpApiError(new Error('server failure'), 503), TravelPlanRepositoryErrorCode.Unavailable],
    [new ApiResponseSchemaContractError(z.number().safeParse('bad').error!, undefined), TravelPlanRepositoryErrorCode.InvalidResponse],
    [new ApiRequestSchemaContractError(z.number().safeParse('bad').error!), TravelPlanRepositoryErrorCode.InvalidRequest],
    [new HttpApiError(new Error('invalid information'), HttpStatus.UnprocessableEntity), TravelPlanRepositoryErrorCode.InvalidRequest],
  ])('technical failure を Repository Error %s に変換し cause を保持する', async (technicalError, expectedCode) => {
    const client = new HttpApiClient(async () => ({ body: response, traceId: undefined }))
    vi.spyOn(client, 'request')
        .mockRejectedValue(technicalError)
    const repository = new TravelPlanHttpApi(client)

    const failure = await repository
        .find(planId)
        .catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.code).toBe(expectedCode)
    expect(failure.cause).toBe(technicalError)
  })

  it('Domain 再構成 failure を InvalidResponse として cause に保持する', async () => {
    const client = new HttpApiClient(async () => ({ body: { ...response, id: '  ' }, traceId: undefined }))
    const repository = new TravelPlanHttpApi(client)

    const failure = await repository
        .find(planId)
        .catch(error => error)

    expect(failure.code).toBe(TravelPlanRepositoryErrorCode.InvalidResponse)
    expect(failure.cause).toBeInstanceOf(ApiResponseSchemaContractError)
  })

  it('Repository Error の再変換は同じ instance を返す', () => {
    const existing = TravelPlanRepositoryError.from(new HttpApiError(new Error('offline'), 503))

    expect(TravelPlanRepositoryError.from(existing)).toBe(existing)
  })

  it('Find は登録済み Place を必須とし、Create / List の通常 Visit はそのまま受理する', async () => {
    const visit = { id: '01a16700-0000-7000-8000-000000000001', place_id: '01a16700-0000-7000-8000-000000000001' }
    const basic = { ...response, visits: [visit] }
    const place = { id: visit.place_id, name: '清水寺', locality: '京都', region_id: 'kansai' }
    const repository = new TravelPlanHttpApi(new HttpApiClient(async () => ({
      body: {
        ...basic,
        visits: [{ ...visit, place }]
      },
      traceId: undefined,
    })))
    expect((await repository.find(planId)).visits[0]).toEqual({ id: TravelPlanVisitId.parse(visit.place_id), travelPlanId: planId, placeId: visit.place_id, place: { id: place.id, name: place.name, locality: place.locality, regionId: 'kansai' } })
    expect(TravelPlanResponseSchema.safeParse(basic).success).toBe(true)
    expect(TravelPlanFindResponseSchema.safeParse(basic).success).toBe(false)
  })

  it.each([
    undefined,
    { id: 'invalid', name: '清水寺', locality: '京都', region_id: 'kansai' },
    { id: '01a16700-0000-7000-8000-000000000001', name: '', locality: '京都', region_id: 'kansai' },
    { id: '01a16700-0000-7000-8000-000000000001', name: '清水寺', locality: '', region_id: 'kansai', extra: true },
    { id: '01a16700-0000-7000-8000-000000000001', name: '清水寺', locality: '京都' },
  ])('Find の不完全な Place は InvalidResponse と schema cause を返す: %j', async (place) => {
    const repository = new TravelPlanHttpApi(new HttpApiClient(async () => ({
      body: {
        ...response,
        visits: [{ id: '01a16700-0000-7000-8000-000000000001', place_id: '01a16700-0000-7000-8000-000000000001', place }],
      },
      traceId: undefined,
    })))
    const failure = await repository
        .find(planId)
        .catch(error => error)
    expect(failure.code).toBe(TravelPlanRepositoryErrorCode.InvalidResponse)
    expect(failure.cause).toBeInstanceOf(ApiResponseSchemaContractError)
  })

  it('Find の Place ID 不一致は Domain invariant の cause / trace を保持する', async () => {
    const repository = new TravelPlanHttpApi(new HttpApiClient(async () => ({
      body: {
        ...response,
        visits: [{
          id:       '01a16700-0000-7000-8000-000000000009',
          place_id: '01a16700-0000-7000-8000-000000000001',
          place:    { id: '01a16700-0000-7000-8000-000000000002', name: '別の場所', locality: '京都', region_id: 'kansai' },
        }],
      },
      traceId: TraceId.parse('invalid-place-response'),
    })))
    const failure = await repository
        .find(planId)
        .catch(error => error)
    expect(failure.code).toBe(TravelPlanRepositoryErrorCode.InvalidResponse)
    expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
    expect(failure.cause.cause).toMatchObject({ code: 'TRAVEL_PLAN_VISIT_PLACE_MISMATCH' })
    expect(failure.cause.traceId).toBe('invalid-place-response')
    expect(TravelPlanFindUseCaseError.from(failure)).toMatchObject({
      code:    'INVALID_TRAVEL_PLAN_DATA',
      traceId: 'invalid-place-response'
    })
  })


  it.each(['plan', 'visit', 'place'] as const)('Find は %s の unknown key を拒否する', async (level) => {
    const place = {
      id:       '01a16700-0000-7000-8000-000000000001',
      name:     '清水寺',
      locality: '京都',
      region_id: 'kansai',
      ...(level === 'place' ? { extra: true } : {})
    }
    const visit = { id: place.id, place_id: place.id, place, ...(level === 'visit' ? { extra: true } : {}) }
    const repository = new TravelPlanHttpApi(new HttpApiClient(async () => ({
      body: {
        ...response,
        visits: [visit],
        ...(level === 'plan' ? { extra: true } : {})
      },
      traceId: undefined,
    })))
    await expect(repository.find(planId)).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidResponse })
  })

})
