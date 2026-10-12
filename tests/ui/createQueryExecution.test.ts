import { useAsyncData } from '#imports'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { Loggers } from '~/support/Logging/Loggers'

const { hydratedSnapshots } = vi.hoisted(() => ({
  hydratedSnapshots: new Map<string, unknown>(),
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
      const error = shallowRef<Error>()
      const status = shallowRef<'idle' | 'pending' | 'success' | 'error'>(hydrated ? 'success' : 'idle')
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

      if (options.immediate && !hydrated) {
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
  vi.clearAllMocks()
  vi.spyOn(Loggers, 'error').mockImplementation(() => undefined)
  vi.spyOn(Loggers, 'debug').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createQueryExecution の hasData', () => {
  it('hydration 相当の snapshot を再実行せず presence として公開する', () => {
    const snapshot = JSON.parse(JSON.stringify({ title: 'hydrated plan' }))
    hydratedSnapshots.set('hydrated', snapshot)
    const useCase = { execute: vi.fn(async () => ({ title: 'new plan' })) }
    const query = createQueryExecution('hydrated', useCase, () => undefined)

    expect(query.data.value).toBe(snapshot)
    expect(query.hasData.value).toBe(true)
    expect(query.hasSucceeded.value).toBe(true)
    expect(query.pending.value).toBe(false)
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
    expect(query.hasData.value).toBe(false)
    expect(query.hasSucceeded.value).toBe(false)
    expect(useCase.execute).not.toHaveBeenCalled()

    const onDataUpdated = vi.fn(() => {
      // data の存在は同期 watcher 内でも観測できるが、success lifecycle はまだ確定しない。
      expect(query.hasData.value).toBe(true)
      expect(query.hasSucceeded.value).toBe(false)
      expect(query.pending.value).toBe(true)
    })
    const stop = watchQueryExecution(query, { onDataUpdated })
    const firstExecution = query.execute()
    expect(query.hasData.value).toBe(false)
    expect(query.pending.value).toBe(true)
    initial.resolve('first plan')
    await firstExecution
    expect(query.hasData.value).toBe(true)
    expect(query.hasSucceeded.value).toBe(true)

    const refresh = Promise.withResolvers<string>()
    useCase.execute.mockImplementationOnce(() => refresh.promise)
    const refreshing = query.refresh()
    expect(query.data.value).toBe('first plan')
    expect(query.hasData.value).toBe(true)
    expect(query.hasSucceeded.value).toBe(false)
    expect(query.pending.value).toBe(true)
    refresh.reject(new Error('refresh failed'))
    await refreshing
    expect(query.data.value).toBeUndefined()
    expect(query.hasData.value).toBe(false)
    expect(query.hasFailed.value).toBe(true)
    expect(query.error.value).toBeInstanceOf(Error)

    useCase.execute.mockResolvedValueOnce('recovered plan')
    await query.refresh()
    expect(query.data.value).toBe('recovered plan')
    expect(query.hasData.value).toBe(true)
    expect(query.hasSucceeded.value).toBe(true)
    expect(query.error.value).toBeUndefined()
    expect(onDataUpdated).toHaveBeenCalledTimes(2)

    query.clear()
    expect(query.data.value).toBeUndefined()
    expect(query.hasData.value).toBe(false)
    expect(query.status.value).toBe('idle')
    expect(query.hasSucceeded.value).toBe(false)
    expect(query.pending.value).toBe(false)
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
