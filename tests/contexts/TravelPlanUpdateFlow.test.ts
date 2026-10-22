import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { once } from 'node:events'
import { createApp, createRouter, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, effectScope, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

import findHandler from '../../server/api/travel-plans/[id].get'
import patchHandler from '../../server/api/travel-plans/[id].patch'
import putHandler from '../../server/api/travel-plans/[id].put'
import traceMiddleware from '../../server/middleware/TraceId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanHttpApi } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanUpdateRequestSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanUpdateRequestSchema'
import type { TravelPlanUpdateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanUpdateRequestSchema'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import type { TravelPlanInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanInput'
import { TravelPlanUpdateUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUpdateUseCaseError'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import { useTravelPlanUpdateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanUpdateUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'

// Nuxt AsyncData の reactive lifecycle だけを代替する。HTTP は実際の H3 endpoint と JSON を通す。
vi.mock('#imports', async () => {
  const { computed, shallowRef } = await import('vue')

  return {
    $fetch: vi.fn(),
    useAsyncData(_key: string, handler: () => Promise<unknown>) {
      const data = shallowRef<unknown>()
      const error = shallowRef<Error>()
      const status = shallowRef('idle')
      const execute = async () => {
        status.value = 'pending'

        try {
          data.value = await handler()
          error.value = undefined
          status.value = 'success'
        }
        catch (thrown) {
          error.value = thrown as Error
          data.value = undefined
          status.value = 'error'
        }
      }

      return {
        clear: () => { data.value = undefined },
        data,
        error,
        execute,
        pending: computed(() => status.value === 'pending'),
        refresh: execute,
        status,
      }
    },
  }
})

const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')
let server: Server
let baseURL: string
const requests: { method: string; body: unknown; json: string | undefined }[] = []
let repository: TravelPlanHttpApi
let useCases: {
  find: ReturnType<typeof useTravelPlanFindUseCase>
  rename: ReturnType<typeof useTravelPlanRenameUseCase>
  update: ReturnType<typeof useTravelPlanUpdateUseCase>
}

beforeAll(async () => {
  const router = createRouter()
    .get('/api/travel-plans/:id', findHandler)
    .patch('/api/travel-plans/:id', patchHandler)
    .put('/api/travel-plans/:id', putHandler)
  const app = createApp().use(traceMiddleware).use(router)
  server = createServer(toNodeListener(app))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('HTTP test server did not bind a TCP address.')
  }
  baseURL = `http://127.0.0.1:${address.port}`

  repository = new TravelPlanHttpApi(new HttpApiClient(async (path, options) => {
    const json = options.body === undefined ? undefined : JSON.stringify(options.body)
    requests.push({ method: options.method ?? 'GET', body: options.body, json })

    return $fetch(path, {
      baseURL,
      body: json,
      headers: json === undefined ? undefined : { 'content-type': 'application/json' },
      method: options.method,
    })
  }))

  const consumer = createSSRApp(defineComponent({
    setup() {
      useCases = {
        find: useTravelPlanFindUseCase(),
        rename: useTravelPlanRenameUseCase(),
        update: useTravelPlanUpdateUseCase(),
      }
      return () => null
    },
  }))
  registerTravelPlanRepository(
    consumer,
    {},
    repository,
  )
  await renderToString(consumer)
})

afterAll(async () => {
  if (server?.listening) {
    const closed = once(server, 'close')
    server.close()
    await closed
  }
})

describe('TravelPlanContentForm の blank 生成', () => {
  it('Query data に依存せず空の入力を構築し、別 Form と Collection を共有しない', () => {
    const first = TravelPlanContentForm.new()
    const second = TravelPlanContentForm.new()

    expect(first).toEqual({
      description: '',
      destination: '',
      endDate: '',
      highlights: [],
      startDate: '',
      title: '',
    })
    expect(second).not.toBe(first)
    expect(second.highlights).not.toBe(first.highlights)

    first.highlights.push('別の画面の未保存入力')
    expect(second.highlights).toEqual([])
  })

  it('undefined の source を blank Form に正規化し、呼び出し間で未保存入力を共有しない', () => {
    const first = TravelPlanContentForm.fromPlan(undefined)
    const second = TravelPlanContentForm.fromPlan(undefined)

    expect(first).toEqual(TravelPlanContentForm.new())
    expect(second).not.toBe(first)
    expect(second.highlights).not.toBe(first.highlights)

    first.title = '取得前の未保存入力'
    first.highlights.push('取得前のハイライト')
    expect(second.title).toBe('')
    expect(second.highlights).toEqual([])
  })
})

describe('TravelPlan 基本情報編集の HTTP Vertical Slice', () => {
  it.each([
    { path: '/api/travel-plans/missing%3F/01a162e1-5b04-708d-b034-8f69ae651789', statusCode: 400 },
    { path: '/api/travel-plans/missing%23/01a162e1-5b04-708d-b034-8f69ae651789', statusCode: 404 },
    { path: '/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789%ZZ', statusCode: 400 },
  ])('不正な raw path $path で別プランを取得・変更しない', async ({ path, statusCode }) => {
    const initial = await repository.findById(planId)
    await expect($fetch(path, { baseURL, retry: 0 })).rejects.toMatchObject({ statusCode })
    await expect($fetch(path, { baseURL, method: 'PATCH', body: { plan_title: '変更しない' }, retry: 0 }))
      .rejects.toMatchObject({ statusCode })
    expect(await repository.findById(planId)).toEqual(initial)
  })

  it.each(['01a162e1-5b04-708d-b034-8f69ae651789?other', '01a162e1-5b04-708d-b034-8f69ae651789#other', '01a162e1-5b04-708d-b034-8f69ae651789/other', '01a162e1-5b04-708d-b034-8f69ae651789%3Fother'])('予約文字を含む未知 ID %s は 01a162e1-5b04-708d-b034-8f69ae651789 を取得・変更しない', async (rawId) => {
    const initial = await repository.findById(planId)
    const path = `/api/travel-plans/${encodeURIComponent(rawId)}`
    await expect($fetch(path, { baseURL, retry: 0 })).rejects.toMatchObject({ statusCode: 400 })
    await expect($fetch(path, { baseURL, method: 'PATCH', body: { plan_title: initial.title }, retry: 0 }))
      .rejects.toMatchObject({ statusCode: 400 })

    expect(await repository.findById(planId)).toEqual(initial)
  })

  it('presence / no value / concrete string / [] を保存・再取得し、Rename と Query refresh も維持する', async () => {
    const scope = effectScope()
    const flow = scope.run(() => {
      const query = createQueryExecution(
        'travel-plan:01a162e1-5b04-708d-b034-8f69ae651789',
        useCases.find,
        () => planId,
        { initial: 'manual' },
      )
      const form = ref(TravelPlanContentForm.fromPlan(query.data.value))
      const command = createCommandExecution(useCases.update)
      let refreshed: Promise<void> | undefined

      watchQueryExecution(query, {
        onDataUpdated(data) {
          form.value = TravelPlanContentForm.fromPlan(data)
        },
      })

      watchCommandExecution(command, {
        onSuccess() {
          refreshed = query.refresh()
        },
      })

      return { query, command, form, afterRefresh: () => refreshed }
    })!

    try {
      await flow.query.execute()
      expect(flow.query.isSuccess.value).toBe(true)
      expect(Object.hasOwn(flow.query.data.value!, 'description')).toBe(false)
      expect(flow.form.value.description).toBe('')
      const initial = flow.query.data.value!

      const save = async (input: TravelPlanInput) => {
        requests.length = 0
        await flow.command.execute(planId, input)
        await flow.afterRefresh()
        expect(flow.command.isSuccess.value).toBe(true)
        expect(flow.query.isSuccess.value).toBe(true)
        expect(requests.map(request => request.method)).toEqual(['PUT', 'GET'])
        return JSON.parse(requests[0]!.json!)
      }

      // whitespace は description 固有の空入力変換以外では変更しない。
      for (const description of ['  文章  ', '   ']) {
        flow.form.value.description = description
        const input = TravelPlanContentForm.toInput(flow.form.value)
        const body = await save(input)

        expect(body.description).toBe(description)
        expect(flow.query.data.value!.description).toBe(description)
        expect(flow.form.value.description).toBe(description)
      }

      // 明示的な再取得では保存値から Form を構築し直す。
      flow.form.value.description = '未保存の入力'
      await flow.query.refresh()
      expect(flow.form.value.description).toBe('   ')

      const { description: _description, ...withoutDescription } = TravelPlanContentForm.toInput(flow.form.value)
      expect(Object.hasOwn(withoutDescription, 'description')).toBe(false)
      requests.length = 0
      await flow.command.execute(planId, withoutDescription as TravelPlanInput)
      expect(flow.command.isError.value).toBe(true)
      expect(requests).toEqual([])
      expect(flow.query.data.value!.description).toBe('   ')
      expect(flow.form.value.description).toBe('   ')

      flow.form.value.description = ''
      flow.form.value.highlights = []
      flow.form.value.title = '基本情報を保存した旅'
      flow.form.value.destination = '  新しい行き先  '
      flow.form.value.startDate = '2026-11-01'
      flow.form.value.endDate = '2026-11-03'
      const noValueInput = TravelPlanContentForm.toInput(flow.form.value)
      expect(Object.hasOwn(noValueInput, 'description')).toBe(true)
      expect(noValueInput.description).toBeUndefined()

      const noValueBody = await save(noValueInput)
      expect(noValueBody.description).toBeNull()
      expect(noValueBody.highlights).toEqual([])
      expect(Object.hasOwn(flow.query.data.value!, 'description')).toBe(true)
      expect(flow.query.data.value!.description).toBeUndefined()
      expect(flow.query.data.value!.highlights).toEqual([])
      expect(flow.query.data.value!.destination).toBe('  新しい行き先  ')
      expect(flow.query.data.value!.startDate).toBe('2026-11-01')
      expect(flow.query.data.value!.endDate).toBe('2026-11-03')
      expect(flow.query.data.value!.id).toBe(initial.id)
      expect(flow.query.data.value!.status).toBe(initial.status)
      expect(flow.form.value.description).toBe('')

      // 保存自体が成功しても再取得が失敗したら入力を保持し、再試行の data で同期する。
      const failedFind = vi.spyOn(repository, 'findById').mockRejectedValueOnce(new Error('一時的な取得失敗'))
      const formBeforeFailedRefresh = flow.form.value
      await flow.command.execute(planId, {
        ...TravelPlanContentForm.toInput(flow.form.value),
        destination: '再取得で反映される行き先',
      })
      await flow.afterRefresh()
      failedFind.mockRestore()

      expect(flow.command.isSuccess.value).toBe(true)
      expect(flow.query.isError.value).toBe(true)
      expect(flow.query.data.value).toBeUndefined()
      expect(flow.form.value).toBe(formBeforeFailedRefresh)

      await flow.query.refresh()
      expect(flow.query.isSuccess.value).toBe(true)
      expect(flow.form.value.destination).toBe('再取得で反映される行き先')
      expect(flow.form.value).not.toBe(formBeforeFailedRefresh)

      const stored = await $fetch<Record<string, unknown>>('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', { baseURL })
      expect(Object.hasOwn(stored, 'description')).toBe(true)
      expect(stored.description).toBeNull()
      expect(stored.highlights).toEqual([])

      const beforeRename = flow.query.data.value!
      requests.length = 0
      await useCases.rename.execute(planId, '  Rename は引き続き使える  ')
      await flow.query.refresh()
      expect(JSON.parse(requests[0]!.json!)).toEqual({ plan_title: 'Rename は引き続き使える' })
      expect(flow.query.data.value).toEqual({ ...beforeRename, title: 'Rename は引き続き使える' })
      expect(Object.hasOwn(flow.query.data.value!, 'description')).toBe(true)
    }
    finally {
      scope.stop()
    }
  })

  it('Collection null を送信前と Server ingress の両方で拒否し保存値を変更しない', async () => {
    const before = await repository.findById(planId)
    const transport = vi.fn()
    const client = new HttpApiClient(transport)
    const invalidBody = {
      destination: before.destination,
      end_date: before.endDate,
      highlights: null,
      plan_title: before.title,
      start_date: before.startDate,
    }

    await expect(client.request('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      body: invalidBody as unknown as TravelPlanUpdateRequest,
      method: HttpMethod.Put,
      requestSchema: TravelPlanUpdateRequestSchema,
    })).rejects.toBeInstanceOf(ApiRequestSchemaContractError)
    expect(transport).not.toHaveBeenCalled()

    await expect($fetch('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      baseURL,
      body: { plan_title: before.title, highlights: null },
      method: 'PATCH',
    })).rejects.toMatchObject({
      statusCode: 422,
      data: { data: { code: 'INVALID_TRAVEL_PLAN_PATCH_REQUEST' } },
    })
    expect(await repository.findById(planId)).toEqual(before)
  })

  it.each([
    { destination: '' },
    { end_date: 'not-a-date' },
    { description: 123 },
    { plan_title: '' },
  ])('不正 PATCH body %j に endpoint 全体の検証エラーコードを返す', async (invalidFields) => {
    const before = await repository.findById(planId)

    await expect($fetch('/api/travel-plans/01a162e1-5b04-708d-b034-8f69ae651789', {
      baseURL,
      body: { plan_title: before.title, ...invalidFields },
      method: 'PATCH',
    })).rejects.toMatchObject({
      statusCode: 422,
      data: { data: { code: 'INVALID_TRAVEL_PLAN_PATCH_REQUEST' } },
    })
    expect(await repository.findById(planId)).toEqual(before)
  })

  it('不正な基本情報を安全な Application Error に変換し、HTTP を送らない', async () => {
    const source = await repository.findById(planId)
    const input = TravelPlanContentForm.toInput(TravelPlanContentForm.fromPlan(source))
    requests.length = 0

    const failure = await useCases.update.execute(planId, {
      ...input,
      startDate: 'not-a-date',
    }).catch(error => error)
    expect(failure.code).toBe(TravelPlanUpdateUseCaseErrorCode.InvalidInformation)
    expect(failure.cause.cause.name).toBe('ApiRequestSchemaContractError')
    expect(requests).toEqual([])
  })

  it('description が継承 property だけの Application 入力を拒否する', async () => {
    const source = await repository.findById(planId)
    const { description: _description, ...fields } = TravelPlanContentForm.toInput(TravelPlanContentForm.fromPlan(source))
    const inherited = Object.assign(Object.create({ description: undefined }), fields)
    requests.length = 0
    await expect(useCases.update.execute(planId, inherited)).rejects.toMatchObject({
      code: TravelPlanUpdateUseCaseErrorCode.InvalidInformation, cause: expect.any(TypeError),
    })
    expect(requests).toEqual([])
    expect(await repository.findById(planId)).toEqual(source)
  })
})
