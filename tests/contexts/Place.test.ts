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
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { PlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/domain/repositories/PlaceRepository'
import { PlaceHttpApi } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/repositories/PlaceHttpApi'
import { PlaceRepositoryError, PlaceRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/Place/infrastructure/errors/PlaceRepositoryError'
import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import { PlaceListUseCaseError, PlaceListUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/Place/usecases/errors/PlaceListUseCaseError'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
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
    const repository = new PlaceHttpApi(new HttpApiClient((url, options) => $fetch(url, {
        baseURL,
        method: options.method
    })))
    const places = await repository.list()
    expect(places).toEqual(PlaceSeeds)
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
    [{ id, name: '', locality: '京都' }],
    [{ id: 'provider-id', name: '清水寺', locality: '京都' }],
    [{ id, name: '清水寺', locality: '京都', plan_id: id }],
    { places: [] },
  ])('不正 response を Domain として公開せず cause を保持する', async (response) => {
    const repository = new PlaceHttpApi(new HttpApiClient(async () => response))
    const error = await repository
        .list()
        .catch(error => error)
    expect(error).toBeInstanceOf(PlaceRepositoryError)
    expect(error.code).toBe(PlaceRepositoryErrorCode.InvalidResponse)
    expect(error.cause).toBeInstanceOf(Error)
  })
})

describe('Place Query composition', () => {
  it('app ごとに Repository を隔離し、取得時だけ DI を使って stateless UseCase を compose する', async () => {
    const firstRepository = { list: vi.fn(async () => []) }
    const first = await resolveUseCases(firstRepository)
    const secondRepository = { list: vi.fn(async () => [{ ...PlaceSeeds[0]!, id: PlaceId.parse(id) }]) }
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
