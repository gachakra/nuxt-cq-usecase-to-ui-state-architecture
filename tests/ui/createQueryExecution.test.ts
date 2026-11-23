import { useAsyncData } from '#imports'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, effectScope, h, isReadonly, onServerPrefetch, ref } from 'vue'
import type { WatchStopHandle } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createError } from 'h3'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import type { QueryExecutionWatcher } from '~/framework/cq-execution/query/watchQueryExecution'
import { UiError } from '~/framework/error/UiError'
import { Loggers } from '~/support/Logging/Loggers'

const { hydratedSnapshots, hydratedErrors } = vi.hoisted(() => ({
  hydratedSnapshots: new Map<string, unknown>(),
  hydratedErrors:    new Map<string, Error>(),
}))

// AsyncData の境界だけを代替し、presence 判定は実際の factory が返す API を観測する。
// hydration 相当の初期 snapshot と、Nuxt の data / error / status 更新順を再現する。
vi.mock('#imports', async () => {
  const { computed, shallowRef } = await import('vue')

  return {
    useAsyncData: vi.fn((
        key: string,
        handler: () => Promise<unknown>,
        options: { immediate: boolean },
    ) => {
      const hydrated = hydratedSnapshots.has(key)
      const data = shallowRef(hydratedSnapshots.get(key))
      const error = shallowRef<Error | undefined>(hydratedErrors.get(key))
      const status = shallowRef<'idle' | 'pending' | 'success' | 'error'>(error.value ? 'error' : hydrated ? 'success' : 'idle')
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

      if (options.immediate
          && !hydrated
          && !error.value) {
        void execute()
      }

      return {
        clear() {
          data.value = undefined
          error.value = undefined
          status.value = 'idle'
        },
        data,
        error,
        execute,
        pending: computed(() => status.value === 'pending'),
        refresh: execute,
        status,
      }
    }),
  }
})

beforeEach(() => {
  hydratedSnapshots.clear()
  hydratedErrors.clear()
  vi.clearAllMocks()
  vi.spyOn(Loggers, 'error')
      .mockImplementation(() => undefined)
  vi.spyOn(Loggers, 'debug')
      .mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createQueryExecution の UI Error Projection', () => {
  it('idle / failure / retained errorでの再取得 / recovery / clearへ追従し、元Errorを保持する', async () => {
    const nextResult = Promise.withResolvers<string>()
    const rawFailure = new Error('technical internal details')
    const useCase = {
      execute: vi.fn()
          .mockRejectedValueOnce(rawFailure)
          .mockImplementationOnce(() => nextResult.promise),
    }
    const query = createQueryExecution(
        'projection',
        useCase,
        () => undefined,
        { initial: 'manual' },
    )

    expect(isReadonly(query.uiError)).toBe(true)
    expect(isReadonly(query.uiErrorMessage)).toBe(true)
    expect(query.uiError.value).toBeUndefined()
    expect(query.uiErrorMessage.value).toBeUndefined()

    await query.execute()
    const normalizedError = query.error.value
    expect(query.isError.value).toBe(true)
    expect(query.uiError.value).toBeInstanceOf(UiError)
    expect(query.uiError.value?.cause).toBe(normalizedError)
    expect(query.uiErrorMessage.value).toBe('予期しないエラーが発生しました。')
    expect(query.uiError.value?.userMessage).not.toContain('technical internal details')

    const running = query.refresh()
    expect(query.isPending.value).toBe(true)
    expect(query.error.value).toBe(normalizedError)
    expect(query.uiError.value).toBeUndefined()
    expect(query.uiErrorMessage.value).toBeUndefined()

    nextResult.resolve('recovered')
    await running
    expect(query.isSuccess.value).toBe(true)
    expect(query.uiError.value).toBeUndefined()
    expect(query.uiErrorMessage.value).toBeUndefined()

    query.clear()
    expect(query.isIdle.value).toBe(true)
    expect(query.uiError.value).toBeUndefined()
  })

  it('hydrated UseCaseError payloadをUI安全な情報へ投影し、通信を再実行しない', () => {
    hydratedErrors.set('hydrated-projection', createError({
      data: {
        type: 'use-case-error',
        code: 'QUERY_FAILED',
        userMessage: '表示できません。',
        traceId: 'trace-from-server',
      },
      message: 'internal SSR message',
    }))
    const useCase = { execute: vi.fn(async () => 'unused') }
    const query = createQueryExecution(
        'hydrated-projection',
        useCase,
        () => undefined,
    )
    expect(query.isError.value).toBe(true)
    expect(query.uiError.value).toBeInstanceOf(UiError)
    expect(query.uiError.value?.cause).toBe(query.error.value)
    expect(query.uiError.value?.code).toBe('QUERY_FAILED')
    expect(query.uiError.value?.traceId).toBe('trace-from-server')
    expect(query.uiErrorMessage.value).toBe('表示できません。')
    expect(useCase.execute).not.toHaveBeenCalled()
  })
})

describe('createQueryExecution の hasData', () => {
  it('hydration 相当の snapshot を再実行せず presence として公開する', () => {
    const snapshot = JSON.parse(JSON.stringify({ title: 'hydrated plan' }))
    hydratedSnapshots.set('hydrated', snapshot)
    const useCase = { execute: vi.fn(async () => ({ title: 'new plan' })) }
    const query = createQueryExecution(
        'hydrated',
        useCase,
        () => undefined
    )

    expect(query.data.value).toBe(snapshot)
    expect(query.hasData.value).toBe(true)
    expect(query.isSuccess.value).toBe(true)
    expect(query.isPending.value).toBe(false)
    expect(useCase.execute).not.toHaveBeenCalled()
    expect(useAsyncData).toHaveBeenCalledWith(
        'hydrated',
        expect.any(Function),
        expect.objectContaining({ immediate: true, server: true }),
    )
  })

  it('未取得、success、retained refresh、failure、recovery、clear に追従する', async () => {
    const initial = Promise.withResolvers<string>()
    const useCase = { execute: vi.fn(() => initial.promise) }
    const query = createQueryExecution(
        'lifecycle',
        useCase,
        () => undefined,
        { initial: 'manual' },
    )
    expect(query.status.value).toBe('idle')
    expect(query.isIdle.value).toBe(true)
    expect(query.hasData.value).toBe(false)
    expect(query.isSuccess.value).toBe(false)
    expect(useCase.execute).not.toHaveBeenCalled()

    const onDataUpdated = vi.fn(() => {
      // data の存在は同期 watcher 内でも観測できるが、success lifecycle はまだ確定しない。
      expect(query.hasData.value).toBe(true)
      expect(query.isSuccess.value).toBe(false)
      expect(query.isPending.value).toBe(true)
    })
    const stop = watchQueryExecution(query, { onDataUpdated })
    const firstExecution = query.execute()
    expect(query.isIdle.value).toBe(false)
    expect(query.hasData.value).toBe(false)
    expect(query.isPending.value).toBe(true)
    initial.resolve('first plan')
    await firstExecution
    expect(query.hasData.value).toBe(true)
    expect(query.isSuccess.value).toBe(true)

    const refresh = Promise.withResolvers<string>()
    useCase.execute.mockImplementationOnce(() => refresh.promise)
    const refreshing = query.refresh()
    expect(query.data.value).toBe('first plan')
    expect(query.hasData.value).toBe(true)
    expect(query.isSuccess.value).toBe(false)
    expect(query.isPending.value).toBe(true)
    refresh.reject(new Error('refresh failed'))
    await refreshing
    expect(query.data.value).toBeUndefined()
    expect(query.hasData.value).toBe(false)
    expect(query.isError.value).toBe(true)
    expect(query.error.value).toBeInstanceOf(Error)

    useCase.execute.mockResolvedValueOnce('recovered plan')
    await query.refresh()
    expect(query.data.value).toBe('recovered plan')
    expect(query.hasData.value).toBe(true)
    expect(query.isSuccess.value).toBe(true)
    expect(query.error.value).toBeUndefined()
    expect(onDataUpdated).toHaveBeenCalledTimes(2)

    query.clear()
    expect(query.data.value).toBeUndefined()
    expect(query.hasData.value).toBe(false)
    expect(query.status.value).toBe('idle')
    expect(query.isIdle.value).toBe(true)
    expect(query.isSuccess.value).toBe(false)
    expect(query.isPending.value).toBe(false)
    expect(onDataUpdated).toHaveBeenCalledTimes(2)
    stop()
  })

  it.each([null, false, 0, ''])('falsy Output %j も current snapshot として扱う', async (output) => {
    const query = createQueryExecution(
        'falsy',
        { execute: async () => output },
        () => undefined,
        { initial: 'manual' },
    )
    expect(query.hasData.value).toBe(false)
    await query.execute()
    expect(query.data.value).toBe(output)
    expect(query.hasData.value).toBe(true)
    query.clear()
    expect(query.hasData.value).toBe(false)
  })
})

describe.each(['standalone', 'method'] as const)('Query observation (%s)', (api) => {

  function observe<Data>(execution: QueryExecution<Data>, watcher: QueryExecutionWatcher<Data>): WatchStopHandle {
    return api === 'method' ? execution.watch(watcher) : watchQueryExecution(execution, watcher)
  }

  it('renders Form synchronization on the server and observes hydrated data without a second query', async () => {
    const output = { title: 'SSRから引き継ぐプラン' }
    const useCase = { execute: vi.fn(async () => output) }
    const serverForm = ref('')
    const app = createSSRApp(defineComponent({
      setup() {

        const query = createQueryExecution(
            'ssr',
            useCase,
            () => undefined,
            { initial: 'manual' },
        )
        observe(query, {
          onDataUpdated: data => {
            serverForm.value = data.title
          }
        })
        onServerPrefetch(() => query.execute())
        return () => h('input', { value: serverForm.value })
      },
    }))

    const html = await renderToString(app)
    expect(html).toContain(`value="${output.title}"`)
    expect(useCase.execute).toHaveBeenCalledTimes(1)

    hydratedSnapshots.set('ssr', JSON.parse(JSON.stringify(output)))
    const browserForm = ref('')
    const query = createQueryExecution(
        'ssr',
        useCase,
        () => undefined,
    )
    const stop = observe(query, {
      onDataUpdated: data => {
        browserForm.value = data.title
      }
    })
    expect(browserForm.value).toBe(serverForm.value)
    expect(useCase.execute).toHaveBeenCalledTimes(1)
    stop()
  })

  it('observes a safe hydrated error immediately and stops data and error together', () => {
    hydratedSnapshots.set('error', null)
    const payload = JSON.parse(JSON.stringify({
      type:        'use-case-error',
      code:        'QUERY_FAILED',
      userMessage: '読み込みに失敗しました。',
      traceId:     'trace-query',
    }))
    const error = createError({ data: payload, message: 'internal message' })
    hydratedErrors.set('error', error)
    const useCase = { execute: vi.fn(async () => null) }
    const query = createQueryExecution(
        'error',
        useCase,
        () => undefined,
    )
    const onDataUpdated = vi.fn()
    const onFailure = vi.fn()
    const stop = observe(query, { onDataUpdated, onFailure })

    expect(onDataUpdated).toHaveBeenCalledExactlyOnceWith(null)
    expect(onFailure).toHaveBeenCalledOnce()
    expect(onFailure.mock.calls[0]?.[0]).toBeInstanceOf(UiError)
    expect(onFailure.mock.calls[0]?.[0].userMessage).toBe('読み込みに失敗しました。')
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(error)
    expect(query.isError.value).toBe(true)
    expect(useCase.execute).not.toHaveBeenCalled()

    stop()
    query.data.value = undefined
    query.error.value = new Error('next error')
    expect(onDataUpdated).toHaveBeenCalledTimes(1)
    expect(onFailure).toHaveBeenCalledTimes(1)
  })

  it('ignores undefined, notifies null, and preserves Nuxt pending Ref and update timing', async () => {
    const result = Promise.withResolvers<null>()
    const query = createQueryExecution(
        'null',
        { execute: () => result.promise },
        () => undefined,
        { initial: 'manual' },
    )
    const asyncData = vi.mocked(useAsyncData).mock.results.at(-1)!.value
    expect(query.isPending).toBe(asyncData.pending)
    const onDataUpdated = vi.fn((data) => {
      expect(data).toBeNull()
      expect(query.hasData.value).toBe(true)
      expect(query.isPending.value).toBe(true)
      expect(query.isSuccess.value).toBe(false)
    })
    const stop = observe(query, { onDataUpdated })
    expect(onDataUpdated).not.toHaveBeenCalled()
    const running = query.execute()
    result.resolve(null)
    await running
    expect(onDataUpdated).toHaveBeenCalledExactlyOnceWith(null)
    query.clear()
    expect(onDataUpdated).toHaveBeenCalledTimes(1)
    stop()
  })

  it('uses the subscription scope and leaves other subscriptions independent', async () => {
    const creationScope = effectScope()
    const query = creationScope.run(() => createQueryExecution(
        'scope',
        { execute: async () => 'next' },
        () => undefined,
        { initial: 'manual' },
    ))!
    const subscriptionScope = effectScope()
    const onDataUpdated = vi.fn()
    subscriptionScope.run(() => observe(query, { onDataUpdated }))
    const otherUpdate = vi.fn()
    const stopOther = query.watch({ onDataUpdated: otherUpdate })
    creationScope.stop()

    await query.execute()
    expect(onDataUpdated).toHaveBeenCalledExactlyOnceWith('next')
    subscriptionScope.stop()
    query.data.value = 'after dispose'
    expect(onDataUpdated).toHaveBeenCalledTimes(1)
    expect(otherUpdate).toHaveBeenCalledTimes(2)
    stopOther()
    query.data.value = 'after stop'
    expect(otherUpdate).toHaveBeenCalledTimes(2)
  })
})
