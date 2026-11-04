import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { ExecutionLogger } from '~/framework/cq-execution/shared/ExecutionLogger'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { Loggers } from '~/support/Logging/Loggers'

const { useAsyncData } = vi.hoisted(() => ({ useAsyncData: vi.fn() }))

vi.mock('#imports', () => ({ useAsyncData }))

class FindUseCaseError extends UseCaseError<'FIND_FAILED'> {

  constructor() {
    super({ code: 'FIND_FAILED', message: 'private detail', userMessage: '取得できませんでした。' })
  }
}

beforeEach(() => {
  vi.spyOn(console, 'error')
      .mockImplementation(() => undefined)
  vi.spyOn(console, 'debug')
      .mockImplementation(() => undefined)
  useAsyncData.mockReturnValue({
      clear:   vi.fn(),
      data:    ref(),
      error:   ref(),
      execute: vi.fn(),
      refresh: vi.fn(),
      pending: ref(false),
      status:  ref(ExecutionStatus.Idle),
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  useAsyncData.mockReset()
})

describe('Execution failure logging', () => {
  it('logs and throws the same Query wrapper, preserving safe payload and original cause', async () => {
    const original = new FindUseCaseError()

    class FindUseCase {
      async execute(): Promise<string> {
        throw original
      }
    }

    const logger = vi.spyOn(Loggers, 'error')
        .mockImplementation(() => undefined)

    createQueryExecution(
        'plan:private-id',
        new FindUseCase(),
        () => undefined
    )
    const handler = useAsyncData.mock.calls[0]?.[1] as () => Promise<string>
    const thrown = await handler().catch(error => error)

    expect(thrown.cause).toBe(original)
    expect(thrown.data).toEqual({
        type:        'use-case-error',
        code:        'FIND_FAILED',
        userMessage: '取得できませんでした。',
        traceId:     undefined,
    })
    expect(logger).toHaveBeenCalledExactlyOnceWith(thrown, {
        title:    'Query execution failed',
        metadata: { boundary: 'QueryExecution', useCase: 'FindUseCase', key: 'plan:private-id' },
    })
  })

  it('keeps the Query wrapper when the low-level logger throws', async () => {
    const original = new FindUseCaseError()
    const logger = vi.spyOn(Loggers, 'error')
        .mockImplementation(() => {
          throw new Error('logger failed')
        })

    createQueryExecution(
        'plan:failure',
        {
            execute: async () => {
              throw original
            }
        },
        () => undefined
    )
    const handler = useAsyncData.mock.calls[0]?.[1] as () => Promise<unknown>
    const thrown = await handler().catch(error => error)

    expect(thrown).toBe(logger.mock.calls[0]?.[0])
    expect(thrown.cause).toBe(original)
    expect(thrown.data.code).toBe('FIND_FAILED')
  })

  it('does not expose unexpected or non-Error Query failure details in the payload', async () => {
    const logger = vi.spyOn(Loggers, 'error')
        .mockImplementation(() => undefined)
    const original = { private: 'detail' }
    createQueryExecution(
        'plan:failure',
        {
            execute: async () => {
              throw original
            }
        },
        () => undefined
    )
    const handler = useAsyncData.mock.calls[0]?.[1] as () => Promise<unknown>
    const thrown = await handler().catch(error => error)

    expect(thrown.cause).toBe(original)
    expect(thrown.data).toBeUndefined()
    expect(logger.mock.calls[0]?.[0]).toBe(thrown)
  })

  it('does not emit a terminal failure log for a successful Query', async () => {
    createQueryExecution(
        'plan:success',
        { execute: async () => 'result' },
        () => undefined
    )
    const handler = useAsyncData.mock.calls[0]?.[1] as () => Promise<string>

    await expect(handler()).resolves.toBe('result')
    expect(console.error).not.toHaveBeenCalled()
  })

  it('preserves Command completion and error identity when both log operations throw', async () => {
    const original = new Error('original')
    vi.spyOn(Loggers, 'error')
        .mockImplementation(() => {
          throw new Error('logger failed')
        })
    vi.spyOn(Loggers, 'debug')
        .mockImplementation(() => {
          throw new Error('logger failed')
        })
    const onFailure = vi.fn()
    const execution = createCommandExecution({
        execute: async () => {
          throw original
        }
    })
    const stop = watchCommandExecution(execution, { onFailure })

    await expect(execution.execute()).resolves.toBeUndefined()

    expect(execution.error.value).toBe(original)
    expect(execution.isPending.value).toBe(false)
    expect(execution.status.value).toBe(ExecutionStatus.Error)
    expect(execution.completion.value).toEqual({ type: 'failure', error: original })
    expect(onFailure).toHaveBeenCalledOnce()
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(original)
    stop()
  })

  it('correlates every overlapping failure without exposing IDs or resetting them on clear', async () => {
    const rejectors: Array<(error: Error) => void> = []
    const logger = vi.spyOn(Loggers, 'error')
        .mockImplementation(() => undefined)
    const execution = createCommandExecution({
        execute: (_input: string) => new Promise<string>((_resolve, reject) => {
          rejectors.push(reject)
        }),
    })
    const onFailure = vi.fn()
    const stop = watchCommandExecution(execution, { onFailure })
    const first = execution.execute('private input 1')
    const second = execution.execute('private input 2')
    const firstError = new Error('first')
    const secondError = new Error('second')

    rejectors[1]!(secondError)
    await second
    expect(execution.isPending.value).toBe(true)
    expect(execution.error.value).toBe(secondError)

    execution.clear()
    rejectors[0]!(firstError)
    await first
    expect(execution.isPending.value).toBe(false)
    expect(execution.error.value).toBe(firstError)
    expect(onFailure).toHaveBeenCalledTimes(2)
    expect(logger.mock.calls.map(call => call[1]?.metadata?.invocationId)).toEqual([2, 1])
    expect(execution.completion.value).toEqual({ type: 'failure', error: firstError })

    const third = execution.execute('private input 3')
    rejectors[2]!(new Error('third'))
    await third
    expect(logger.mock.calls[2]?.[1]?.metadata?.invocationId).toBe(3)
    expect(JSON.stringify(logger.mock.calls.map(call => call[1]))).not.toContain('private input')
    stop()
  })

  it('logs the same wrapper retained for a non-Error Command throw', async () => {
    const logger = vi.spyOn(Loggers, 'error')
        .mockImplementation(() => undefined)
    const thrown = { private: 'detail' }
    const execution = createCommandExecution({
        execute: async () => {
          throw thrown
        }
    })

    await execution.execute()

    expect(execution.error.value).toBeInstanceOf(Error)
    expect(execution.error.value?.cause).toBe(thrown)
    expect(logger.mock.calls[0]?.[0]).toBe(execution.error.value)
  })

  it('keeps IDs local to each Execution instance', async () => {
    const logger = vi.spyOn(Loggers, 'error')
        .mockImplementation(() => undefined)
    const useCase = {
        execute: async () => {
          throw new Error('failure')
        }
    }

    await createCommandExecution(useCase).execute()
    await createCommandExecution(useCase).execute()

    expect(logger.mock.calls.map(call => call[1]?.metadata?.invocationId)).toEqual([1, 1])
  })

  it('does not propagate failures while obtaining a UseCase display name', () => {
    const useCase = Object.create(null)
    Object.defineProperty(
        useCase,
        'constructor',
        {
            get: () => {
              throw new Error('getter failed')
            }
        }
    )

    expect(() => {
      ExecutionLogger.commandFailed(
          new Error('original'),
          useCase,
          1,
      )
    }).not.toThrow()
    expect(console.error).toHaveBeenCalledOnce()
    expect(vi.mocked(console.error).mock.calls[0]?.[0]).toContain('useCase: AnonymousUseCase')
  })
})

describe('Watcher dispatch logging', () => {
  it('logs hydrated Query reactions without replaying a terminal Error trace', () => {
    const execution = createQueryExecution(
        'plan:hydrated',
        { execute: async () => 'unused' },
        () => undefined
    )
    execution.data.value = 'private output'
    execution.error.value = new FindUseCaseError()
    const onDataUpdated = vi.fn()
    const onFailure = vi.fn()
    const stop = watchQueryExecution(execution, { onDataUpdated, onFailure })

    expect(onDataUpdated).toHaveBeenCalledExactlyOnceWith('private output')
    expect(onFailure).toHaveBeenCalledOnce()
    expect(console.debug).toHaveBeenCalledTimes(2)
    expect(vi.mocked(console.debug).mock.calls[0]?.[0]).toContain('query.watch.dataUpdated')
    expect(vi.mocked(console.debug).mock.calls[1]?.[0]).toContain('query.watch.failure')
    expect(console.error).not.toHaveBeenCalled()
    expect(JSON.stringify(vi.mocked(console.debug).mock.calls)).not.toContain('private output')
    expect(JSON.stringify(vi.mocked(console.debug).mock.calls)).not.toContain('private detail')

    execution.data.value = undefined
    execution.error.value = undefined
    expect(console.debug).toHaveBeenCalledTimes(2)
    stop()
    execution.data.value = 'after stop'
    expect(console.debug).toHaveBeenCalledTimes(2)
  })

  it('dispatches Query callbacks even when debug logging throws', () => {
    vi.spyOn(Loggers, 'debug')
        .mockImplementation(() => {
          throw new Error('logger failed')
        })
    const execution = createQueryExecution(
        'plan:hydrated',
        { execute: async () => 'unused' },
        () => undefined
    )
    execution.data.value = 'hydrated'
    execution.error.value = new FindUseCaseError()
    const onDataUpdated = vi.fn()
    const onFailure = vi.fn()
    const stop = watchQueryExecution(execution, { onDataUpdated, onFailure })

    expect(onDataUpdated).toHaveBeenCalledExactlyOnceWith('hydrated')
    expect(onFailure).toHaveBeenCalledOnce()
    stop()
  })

  it('logs a terminal Command failure once and a watcher dispatch without a trace', async () => {
    const execution = createCommandExecution({
        execute: async () => {
          throw new Error('private detail')
        }
    })
    const stop = watchCommandExecution(execution, { onFailure: vi.fn() })

    await execution.execute()

    expect(console.error).toHaveBeenCalledOnce()
    expect(console.debug).toHaveBeenCalledExactlyOnceWith('command.watch.failure\nboundary: CommandExecution\nruntime: server')
    stop()
  })

  it('logs Command success dispatch before calling the reaction even when the sink fails', async () => {
    const order: string[] = []
    vi.spyOn(Loggers, 'debug')
        .mockImplementation(() => {
          order.push('dispatch');
          throw new Error('logger failed')
        })
    const execution = createCommandExecution({ execute: async () => 'saved' })
    const stop = watchCommandExecution(execution, {
        onSuccess: () => {
          order.push('callback')
        }
    })

    await expect(execution.execute()).resolves.toBe('saved')

    expect(order).toEqual(['dispatch', 'callback'])
    expect(execution.isPending.value).toBe(false)
    expect(console.error).not.toHaveBeenCalled()
    stop()
  })

  it('does not log reactions when no callback is registered', async () => {
    const execution = createCommandExecution({ execute: async () => 'saved' })
    const stop = watchCommandExecution(execution, {})

    await execution.execute()

    expect(console.debug).not.toHaveBeenCalled()
    stop()
  })
})
