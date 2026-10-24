import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { TravelPlanRepositoryError, TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanRenameRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import { TravelPlanResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

const response = {
  destination: '直島',
  end_date: '2026-10-14',
  highlights: ['美術館'],
  visits: [],
  id: '01a162e1-5b04-708d-b034-8f69ae651789',
  start_date: '2026-10-11',
  status: TravelPlanStatus.Draft,
  title: '秋の旅',
}
const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')

describe('TravelPlanHttpApi', () => {
  it('List は全要素を Domain へ写し、Server の順序と空配列を保持する', async () => {
    const transport = vi.fn(async () => [response])
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    expect((await repository.list()).map(plan => plan.id)).toEqual([planId])
    expect(transport).toHaveBeenCalledWith('/api/travel-plans', { method: HttpMethod.Get })
    transport.mockResolvedValueOnce([])
    expect(await repository.list()).toEqual([])
  })

  it.each([response, [response, { ...response, id: 'demo' }], [response, { ...response, highlights: null }]])('List の不正 response を丸ごと拒否する', async (invalidResponse) => {
    const repository = new TravelPlanHttpApi(new HttpApiClient(async () => invalidResponse))
    await expect(repository.list()).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidResponse })
  })

  it('Create は ID / status を含めず DTO を送り、発行済み ID を返す', async () => {
    const transport = vi.fn(async () => response)
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const created = await repository.create({
      title: TravelPlanTitle.parse('新しい旅'),
      destination: '京都',
      startDate: '2027-05-01',
      endDate: '2027-05-02',
      description: undefined,
      highlights: [],
    }, [])
    expect(created.id).toBe(planId)
    expect(transport).toHaveBeenCalledWith('/api/travel-plans', {
      method: HttpMethod.Post,
      body: { plan_title: '新しい旅', destination: '京都', start_date: '2027-05-01', end_date: '2027-05-02', description: null, highlights: [], place_ids_to_visit: [] },
    })
  })

  it('Create の不正な日付順は送信前に拒否する', async () => {
    const transport = vi.fn(async () => response)
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    await expect(repository.create({
      title: TravelPlanTitle.parse('旅'), destination: '京都',
      startDate: '2027-05-02', endDate: '2027-05-01', highlights: [],
    }, [])).rejects.toMatchObject({ code: TravelPlanRepositoryErrorCode.InvalidRequest })
    expect(transport).not.toHaveBeenCalled()
  })

  it.each(['01a162e1-5b04-708d-b034-8f69ae651789', '01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af'])('valid ID %s を各 HTTP operation で保持する', async (rawId) => {
    const transport = vi.fn(async (_path: string) => ({ ...response, id: rawId }))
    const repository = new TravelPlanHttpApi(new HttpApiClient(transport))
    const id = TravelPlanId.parse(rawId)
    const plan = await repository.findById(id)
    await repository.rename(id, plan.title)
    await repository.update(id, plan, [])

    expect(transport).toHaveBeenCalledTimes(3)
    for (const [path] of transport.mock.calls) {
      expect(path).toBe(`/api/travel-plans/${rawId}`)
    }
  })

  it('TravelPlanRepository として findById の endpoint、method、response schema を選ぶ', async () => {
    const client = new HttpApiClient(async () => response)
    const request = vi.spyOn(client, 'request')
    const repository: TravelPlanRepository = new TravelPlanHttpApi(client)

    const plan = await repository.findById(planId)

    expect(request).toHaveBeenCalledWith('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      method: HttpMethod.Get,
      responseSchema: TravelPlanResponseSchema,
    })
    expect(plan.id).toBe(planId)
    expect(plan.title).toBe(TravelPlanTitle.parse(response.title))
  })

  it('rename の Domain input を request candidate へ写し、両 schema を指定する', async () => {
    const transport = vi.fn(async () => response)
    const client = new HttpApiClient(transport)
    const request = vi.spyOn(client, 'request')
    const repository = new TravelPlanHttpApi(client)
    const title = TravelPlanTitle.parse('新しい旅')

    const plan = await repository.rename(planId, title)

    expect(request).toHaveBeenCalledWith('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      body: { plan_title: '新しい旅' },
      method: HttpMethod.Patch,
      requestSchema: TravelPlanRenameRequestSchema,
      responseSchema: TravelPlanResponseSchema,
    })
    expect(transport).toHaveBeenCalledWith('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      body: { plan_title: '新しい旅' },
      method: HttpMethod.Patch,
    })
    expect(plan.id).toBe(planId)
  })

  it.each([
    [new HttpApiError(new Error('not found'), HttpStatus.NotFound), TravelPlanRepositoryErrorCode.NotFound],
    [new HttpApiError(new Error('conflict'), HttpStatus.Conflict), TravelPlanRepositoryErrorCode.Conflict],
    [new HttpApiError(new Error('server failure'), 503), TravelPlanRepositoryErrorCode.Unavailable],
    [new ApiResponseSchemaContractError(z.number().safeParse('bad').error!), TravelPlanRepositoryErrorCode.InvalidResponse],
    [new ApiRequestSchemaContractError(z.number().safeParse('bad').error!), TravelPlanRepositoryErrorCode.InvalidRequest],
    [new HttpApiError(new Error('invalid information'), HttpStatus.UnprocessableEntity), TravelPlanRepositoryErrorCode.InvalidRequest],
  ])('technical failure を Repository Error %s に変換し cause を保持する', async (technicalError, expectedCode) => {
    const client = new HttpApiClient(async () => response)
    vi.spyOn(client, 'request').mockRejectedValue(technicalError)
    const repository = new TravelPlanHttpApi(client)

    const failure = await repository.findById(planId).catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.code).toBe(expectedCode)
    expect(failure.cause).toBe(technicalError)
  })

  it('Domain 再構成 failure を InvalidResponse として cause に保持する', async () => {
    const client = new HttpApiClient(async () => ({ ...response, id: '  ' }))
    const repository = new TravelPlanHttpApi(client)

    const failure = await repository.findById(planId).catch(error => error)

    expect(failure.code).toBe(TravelPlanRepositoryErrorCode.InvalidResponse)
    expect(failure.cause).toBeInstanceOf(ApiResponseSchemaContractError)
  })

  it('Repository Error の再変換は同じ instance を返す', () => {
    const existing = TravelPlanRepositoryError.from(new HttpApiError(new Error('offline'), 503))

    expect(TravelPlanRepositoryError.from(existing)).toBe(existing)
  })
})
