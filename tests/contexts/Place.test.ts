import { createServer } from 'node:http'
import { once } from 'node:events'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'

import listHandler from '../../server/api/places/index.get'
import { PlaceSeeds } from '../../server/contexts/TravelPlanner/seeds/PlaceSeeds'
import { PlaceStore } from '../../server/contexts/TravelPlanner/persistence/PlaceStore'
import traceMiddleware from '../../server/middleware/TraceId'
import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import type { PlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/domain/repositories/PlaceRepository'
import { PlaceHttpApi } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/repositories/PlaceHttpApi'
import { PlaceRepositoryError, PlaceRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/errors/PlaceRepositoryError'
import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import { PlaceListUseCaseError, PlaceListUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/Place/usecases/errors/PlaceListUseCaseError'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { PlaceMapper } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/mappers/PlaceMapper'
import { TraceId } from '~/support/Tracing/TraceId'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { Loggers } from '~/support/Logging/Loggers'

const id = PlaceSeeds[0]!.id
const server = createServer(toNodeListener(createApp()
    .use(traceMiddleware)
    .use(
        createRouter().get('/api/places', listHandler),
    )))
let baseURL: string
const log = vi.spyOn(Loggers, 'error')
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
})

describe('Place ID / persistence / HTTP boundary', () => {
  it.each([
    '', 'demo', 'ChIJ-google-provider-id', id.toUpperCase(), ` ${id}`, `${id} `,
    id.replace('-7000-', '-4000-'), `${id}%3Fother`, `${id}?other`,
  ])('不正 ID %s を補正せず拒否する', (value) => {
    expect(PlaceId.isValid(value)).toBe(false)
    expect(() => PlaceId.parse(value)).toThrow(RangeError)
  })

  it('固定9 Region と既存3 Spot の ID を保ち、すべての Region に Spot がある', () => {
    expect(Region.all.map(region => region.name)).toEqual(['北海道', '東北', '関東', '中部', '関西', '中国', '四国', '九州', '沖縄'])
    const spots = PlaceStore.list()
    expect(spots.slice(0, 3).map(place => [place.id, place.name, place.region_id])).toEqual([
      ['01a16700-0000-7000-8000-000000000001', '清水寺', 'kansai'],
      ['01a16700-0000-7000-8000-000000000002', '伏見稲荷大社', 'kansai'],
      ['01a16700-0000-7000-8000-000000000003', '地中美術館', 'shikoku'],
    ])
    expect(new Set(spots.map(spot => spot.region_id))).toEqual(new Set(RegionId.all))
    expect(new Set(spots.map(spot => spot.id)).size).toBe(spots.length)
    expect(spots.every(spot => PlaceId.isValid(spot.id) && !RegionId.isValid(spot.id))).toBe(true)
    expect(RegionId.all.every(regionId => !PlaceId.isValid(regionId) && PlaceStore.findById(regionId) === undefined)).toBe(true)
  })

  it('形式だけを検証し、正形式の未知 ID を受理する', () => {
    const unknown = '01a16700-0000-7000-8000-000000000099'
    expect(PlaceId.parse(id)).toBe(id)
    expect(PlaceId.parse(unknown)).toBe(unknown)
    expect(PlaceStore.findById(unknown)).toBeUndefined()
    for (const value of [undefined, null, 123, {}, []]) expect(PlaceId.isValid(value)).toBe(false)
  })

  it('固定 Seed を返し、取得値を変更しても保存値や元の Seed を変更しない', () => {
    const places = PlaceStore.list()
    expect(places).toEqual(PlaceSeeds)
    Object.assign(places[0]!, { name: 'caller mutation' })
    places.pop()
    const place = PlaceStore.findById(id)!
    Object.assign(place, { locality: 'caller mutation' })
    expect(PlaceStore.list()).toEqual(PlaceSeeds)
    expect(PlaceStore.findById(id)).toEqual(PlaceSeeds[0])
  })

  it('実 HTTP の Zod boundary から Domain object へ mapping できる', async () => {
    const repository = new PlaceHttpApi(new HttpApiClient(async (url, options) => {
      const response = await $fetch.raw(url, {
        baseURL,
        method: options.method,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      })
      return { body: response._data, traceId: TraceId.tryParse(response.headers.get('x-trace-id')) }
    }))
    const places = await repository.list()
    expect(places).toEqual(PlaceSeeds.map(({ region_id, ...spot }) => ({ ...spot, regionId: region_id })))
    expect(places[0]!.id).toBe(PlaceId.parse(id))
    expect(await $fetch('/api/places?sort=ignored', { baseURL })).toEqual(PlaceSeeds)
  })

  it.each(['/api/places%3Fother', '/api/places/%3Fother'])('raw path %s の collection alias を400で拒否する', async (path) => {
    const error = await $fetch(path, { baseURL, retry: 0 }).catch(error => error)
    expect(error.statusCode).toBe(400)
    expect(error.data.data.code).toBe('INVALID_PLACE_COLLECTION_PATH')
    expect(error.data.data.traceId).toBe(error.response.headers.get('x-trace-id'))
    expect(log.mock.lastCall?.[0].message).toContain('[TravelPlanner/Place]')
  })

  it.each([
    [{ id, name: '', locality: '京都', region_id: 'kansai' }],
    [{ id: 'provider-id', name: '清水寺', locality: '京都', region_id: 'kansai' }],
    [{ id, name: '清水寺', locality: '京都', region_id: 'kansai', plan_id: id }],
    [{ id, name: '清水寺', locality: '京都' }],
    [{ id, name: '清水寺', locality: '京都', region_id: 'unknown-region' }],
    { places: [] },
  ])('不正 response を Domain として公開せず cause を保持する', async (response) => {
    const repository = new PlaceHttpApi(new HttpApiClient(async () => ({ body: response, traceId: undefined })))
    const error = await repository
        .list()
        .catch(error => error)
    expect(error).toBeInstanceOf(PlaceRepositoryError)
    expect(error.code).toBe(PlaceRepositoryErrorCode.InvalidResponse)
    expect(error.cause).toBeInstanceOf(Error)
  })

  it('Schema 通過後の未知の Mapper failure は Unexpected として元の cause と trace を保つ', async () => {
    const original = new RangeError('private mapping failure')
    const traceId = TraceId.parse('place-mapping-response')
    const mapper = vi.spyOn(PlaceMapper, 'toDomain').mockImplementationOnce(() => {
      throw original
    })
    try {
      const repository = new PlaceHttpApi(new HttpApiClient(async () => ({ body: [PlaceSeeds[0]], traceId })))
      const failure = await repository.list().catch(error => error)
      expect(failure).toBeInstanceOf(PlaceRepositoryError)
      expect(failure).toMatchObject({ code: PlaceRepositoryErrorCode.Unexpected, traceId })
      expect(failure.cause).toBeInstanceOf(ApiResponseMappingError)
      expect(failure.cause.cause).toBe(original)
    }
    finally {
      mapper.mockRestore()
    }
  })
})

describe('Place Query composition', () => {
  it('app ごとに Repository を隔離し、取得時だけ DI を使って stateless UseCase を compose する', async () => {
    const firstRepository = { list: vi.fn(async () => []) }
    const first = await resolveUseCases(firstRepository)
    const { name, locality, region_id } = PlaceSeeds[0]!
    const secondRepository = { list: vi.fn(async () => [{ id: PlaceId.parse(id), name, locality, regionId: region_id }]) }
    const second = await resolveUseCases(secondRepository)
    expect(first[0]).not.toBe(first[1])
    await expect(first[0].execute()).resolves.toEqual([])
    await expect(second[0].execute()).resolves.toHaveLength(1)
    expect(firstRepository.list).toHaveBeenCalledOnce()
    expect(secondRepository.list).toHaveBeenCalledOnce()
  })

  it('HTTP → Repository → UseCase の cause / trace を残し、安全な Application error に変換する', async () => {
    const transport = Object.assign(new Error('private details'), { data: { data: { traceId: 'trace-place' } } })
    const repositoryError = PlaceRepositoryError.from(new HttpApiError(transport, 503))
    const [useCase] = await resolveUseCases({
      list: async () => {
        throw repositoryError
      }
    })
    const error = await useCase
        .execute()
        .catch(error => error)
    expect(error).toBeInstanceOf(PlaceListUseCaseError)
    expect(error.code).toBe(PlaceListUseCaseErrorCode.Unavailable)
    expect(error.cause).toBe(repositoryError)
    expect(error.cause.cause.cause).toBe(transport)
    expect(error.traceId).toBe('trace-place')
    expect(error.userMessage).not.toContain('private details')
  })
})

async function resolveUseCases(repository: PlaceRepository) {

  let result!: [ReturnType<typeof usePlaceListUseCase>, ReturnType<typeof usePlaceListUseCase>]
  const app = createSSRApp(defineComponent({
    setup() {
      result = [usePlaceListUseCase(), usePlaceListUseCase()]
      return () => null
    },
  }))
  registerPlaceRepository(
      app,
      {},
      repository,
  )
  await renderToString(app)
  return result
}
