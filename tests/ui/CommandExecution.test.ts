import { isReadonly, nextTick, triggerRef, watch } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { CommandExecutionCompletionType } from '~/framework/cq-execution/command/CommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { UiError } from '~/framework/error/UiError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { TraceId } from '~/support/Tracing/TraceId'

class TestCommandUseCaseError extends UseCaseError<'SAVE_FAILED'> {

  public constructor() {
    super({
      code: 'SAVE_FAILED',
      message: 'technical save detail',
      traceId: TraceId.parse('trace-456'),
      userMessage: '保存できませんでした。',
    })
  }
}

describe('createCommandExecution', () => {
  it('keeps the successful UseCase output unchanged in reactive state', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async (input: number) => input * 2,
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    expect(execution.hasFailed.value).toBe(false)
    expect(execution.hasSucceeded.value).toBe(false)
    const pending = execution.execute(21)
    expect(execution.pending.value).toBe(true)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.hasFailed.value).toBe(false)
    expect(execution.hasSucceeded.value).toBe(false)

    await pending
    await nextTick()

    expect(execution.data.value).toBe(42)
    expect(execution.pending.value).toBe(false)
    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.hasFailed.value).toBe(false)
    expect(execution.hasSucceeded.value).toBe(true)
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onSuccess).toHaveBeenCalledWith(42)
    stop()
  })

  it('forwards multiple positional inputs to the CommandUseCase', async () => {
    const executeUseCase = vi.fn(async (planId: string, title: string) => `${planId}:${title}`)
    const execution = createCommandExecution({ execute: executeUseCase })

    await expect(execution.execute('demo', '春の旅')).resolves.toBe('demo:春の旅')
    expect(executeUseCase).toHaveBeenCalledWith('demo', '春の旅')
  })

  it('does not treat a status trigger as a new command success', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async () => 'saved',
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    await execution.execute()
    triggerRef(execution.status)

    expect(onSuccess).toHaveBeenCalledOnce()
    stop()
  })

  it('exposes completion as read-only and does not replay it when triggered externally', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({ execute: async () => 'saved' })
    const stop = watchCommandExecution(execution, { onSuccess })

    expect(isReadonly(execution.completion)).toBe(true)

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      Reflect.set(execution.completion, 'value', {
        type: CommandExecutionCompletionType.Success,
        data: 'forged',
      })
    }
    finally {
      warn.mockRestore()
    }

    expect(execution.completion.value).toBeUndefined()
    expect(onSuccess).not.toHaveBeenCalled()

    await execution.execute()
    triggerRef(execution.completion)

    expect(onSuccess).toHaveBeenCalledExactlyOnceWith('saved')
    stop()
  })

  it('does not replace a newer pending state after a data watcher starts another command', async () => {
    let resolveSecond!: (value: string) => void
    const secondResult = new Promise<string>((resolve) => {
      resolveSecond = resolve
    })
    let attempts = 0
    let secondExecution: Promise<string | undefined> | undefined
    const execution = createCommandExecution({
      execute: async () => {
        attempts += 1

        return attempts === 1 ? 'first' : await secondResult
      },
    })
    const stop = watch(
      execution.data,
      (data) => {
        if (data === 'first') {
          secondExecution = execution.execute()
        }
      },
      { flush: 'sync' },
    )

    await execution.execute()

    expect(attempts).toBe(2)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)

    resolveSecond('second')
    await secondExecution

    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.data.value).toBe('second')
    stop()
  })

  it('keeps pending after clear and still reports the running command completion', async () => {
    let resolveCommand!: (value: string) => void
    const commandResult = new Promise<string>((resolve) => {
      resolveCommand = resolve
    })
    const execution = createCommandExecution({
      execute: async () => await commandResult,
    })
    const onSuccess = vi.fn()
    const stop = watchCommandExecution(execution, { onSuccess })

    const pending = execution.execute()
    execution.clear()

    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)
    expect(execution.data.value).toBeUndefined()

    resolveCommand('saved')
    await expect(pending).resolves.toBe('saved')

    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.data.value).toBe('saved')
    expect(onSuccess).toHaveBeenCalledExactlyOnceWith('saved')
    stop()
  })

  it('keeps a command started by a synchronous data watcher pending during clear', async () => {
    let resolveSecond!: (value: string) => void
    const secondResult = new Promise<string>((resolve) => {
      resolveSecond = resolve
    })
    let attempts = 0
    let secondExecution: Promise<string | undefined> | undefined
    const execution = createCommandExecution({
      execute: async () => {
        attempts += 1

        return attempts === 1 ? 'first' : await secondResult
      },
    })

    await execution.execute()
    const stop = watch(
      execution.data,
      (data) => {
        if (data === undefined) {
          secondExecution = execution.execute()
        }
      },
      { flush: 'sync' },
    )

    execution.clear()

    expect(attempts).toBe(2)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)

    resolveSecond('second')
    await secondExecution

    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.data.value).toBe('second')
    stop()
  })

  it('still starts a command when a synchronous status watcher clears its display state', async () => {
    const executeUseCase = vi.fn(async () => 'saved')
    const execution = createCommandExecution({ execute: executeUseCase })

    await execution.execute()
    const stop = watch(
      execution.status,
      (status) => {
        if (status === ExecutionStatus.Pending) {
          execution.clear()
        }
      },
      { flush: 'sync' },
    )

    await expect(execution.execute()).resolves.toBe('saved')

    expect(executeUseCase).toHaveBeenCalledTimes(2)
    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.pending.value).toBe(false)
    expect(execution.data.value).toBe('saved')
    stop()
  })

  it('emits success for a command whose output is undefined', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async () => undefined,
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    await execution.execute()

    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onSuccess).toHaveBeenCalledWith(undefined)
    stop()
  })

  it('does not hide the runtime in which the command transition occurs', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async () => 'server-capable result',
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    await execution.execute()

    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onSuccess).toHaveBeenCalledWith('server-capable result')
    stop()
  })

  it('keeps the raw UseCaseError in Execution and exposes UiError to the watcher', async () => {
    const failure = new TestCommandUseCaseError()
    const onFailure = vi.fn()
    const execution = createCommandExecution({
      execute: async () => {
        throw failure
      },
    })
    const stop = watchCommandExecution(execution, { onFailure })

    await execution.execute()

    expect(execution.error.value).toBe(failure)
    expect(execution.status.value).toBe(ExecutionStatus.Error)
    expect(execution.hasFailed.value).toBe(true)
    expect(execution.hasSucceeded.value).toBe(false)
    expect(onFailure).toHaveBeenCalledTimes(1)

    const uiError = onFailure.mock.calls[0]?.[0]
    expect(uiError).toBeInstanceOf(UiError)
    expect(uiError.message).toBe('保存できませんでした。')
    expect(uiError.userMessage).toBe('保存できませんでした。')
    expect(uiError.cause).toBe(failure)
    stop()
  })

  it('wraps a non-Error throw while preserving the original value as cause', async () => {
    const thrown = { reason: 'unexpected rejection' }
    const onFailure = vi.fn()
    const execution = createCommandExecution({
      execute: async () => {
        throw thrown
      },
    })
    const stop = watchCommandExecution(execution, { onFailure })

    await expect(execution.execute()).resolves.toBeUndefined()

    expect(execution.error.value).toBeInstanceOf(Error)
    expect(execution.error.value?.message).toBe('CommandUseCase threw a non-Error value.')
    expect(execution.error.value?.cause).toBe(thrown)
    expect(onFailure).toHaveBeenCalledOnce()
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(execution.error.value)
    stop()
  })

  it('reports each failure even when the UseCase throws the same Error instance', async () => {
    const failure = new TestCommandUseCaseError()
    const onFailure = vi.fn()
    const execution = createCommandExecution({
      execute: async () => {
        throw failure
      },
    })
    const stop = watchCommandExecution(execution, { onFailure })

    await execution.execute()
    await execution.execute()

    expect(onFailure).toHaveBeenCalledTimes(2)
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(failure)
    expect(onFailure.mock.calls[1]?.[0].cause).toBe(failure)
    stop()
  })

  it('retains the last successful output when another command starts until clear or completion', async () => {
    let resolveSecond!: (value: string) => void
    const secondResult = new Promise<string>(resolve => { resolveSecond = resolve })
    let attempts = 0
    const execution = createCommandExecution({
      execute: async () => {
        attempts += 1

        return attempts === 1 ? 'first' : await secondResult
      },
    })

    await execution.execute()
    const second = execution.execute()

    expect(execution.data.value).toBe('first')
    expect(execution.error.value).toBeUndefined()
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.hasSucceeded.value).toBe(false)

    execution.clear()

    expect(execution.data.value).toBeUndefined()
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)

    resolveSecond('second')
    await second

    expect(execution.data.value).toBe('second')
    expect(execution.status.value).toBe(ExecutionStatus.Success)
  })

  it('exposes an intermediate failure while another command remains pending', async () => {
    let resolveFirst!: (value: string) => void
    let rejectSecond!: (reason: Error) => void
    const firstResult = new Promise<string>(resolve => { resolveFirst = resolve })
    const secondResult = new Promise<string>((_, reject) => { rejectSecond = reject })
    const failure = new TestCommandUseCaseError()
    const onFailure = vi.fn()
    const execution = createCommandExecution({
      execute: async (index: number) => await (index === 1 ? firstResult : secondResult),
    })
    const stop = watchCommandExecution(execution, { onFailure })

    const first = execution.execute(1)
    const second = execution.execute(2)

    rejectSecond(failure)
    await expect(second).resolves.toBeUndefined()

    expect(onFailure).toHaveBeenCalledOnce()
    expect(execution.data.value).toBeUndefined()
    expect(execution.error.value).toBe(failure)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)
    expect(execution.hasFailed.value).toBe(false)

    resolveFirst('first')
    await first

    expect(execution.data.value).toBe('first')
    expect(execution.error.value).toBeUndefined()
    expect(execution.status.value).toBe(ExecutionStatus.Success)
    stop()
  })

  it('notifies both successes while pending tracks all overlapping invocations', async () => {
    let resolveFirst!: (value: string) => void
    let resolveSecond!: (value: string) => void
    const firstResult = new Promise<string>(resolve => { resolveFirst = resolve })
    const secondResult = new Promise<string>(resolve => { resolveSecond = resolve })
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async (index: number) => await (index === 1 ? firstResult : secondResult),
    })
    const observedStatuses: ExecutionStatus[] = []
    const stop = watchCommandExecution(execution, {
      onSuccess(data) {
        observedStatuses.push(execution.status.value)
        onSuccess(data)
      },
    })

    const first = execution.execute(1)
    const second = execution.execute(2)

    resolveSecond('second')
    await expect(second).resolves.toBe('second')

    expect(onSuccess).toHaveBeenCalledExactlyOnceWith('second')
    expect(execution.pending.value).toBe(true)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.data.value).toBe('second')
    expect(execution.error.value).toBeUndefined()
    expect(execution.hasSucceeded.value).toBe(false)
    expect(execution.hasFailed.value).toBe(false)

    resolveFirst('first')
    await expect(first).resolves.toBe('first')

    expect(onSuccess.mock.calls.map(([value]) => value)).toEqual(['second', 'first'])
    expect(observedStatuses).toEqual([
      ExecutionStatus.Pending,
      ExecutionStatus.Success,
    ])
    expect(execution.pending.value).toBe(false)
    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.data.value).toBe('first')
    stop()
  })

  it('reports an earlier failure after a later success and makes it the final state', async () => {
    let rejectFirst!: (reason: Error) => void
    let resolveSecond!: (value: string) => void
    const firstResult = new Promise<string>((_, reject) => { rejectFirst = reject })
    const secondResult = new Promise<string>(resolve => { resolveSecond = resolve })
    const failure = new TestCommandUseCaseError()
    const onSuccess = vi.fn()
    const onFailure = vi.fn()
    const execution = createCommandExecution({
      execute: async (index: number) => await (index === 1 ? firstResult : secondResult),
    })
    const stop = watchCommandExecution(execution, { onSuccess, onFailure })

    const first = execution.execute(1)
    const second = execution.execute(2)

    resolveSecond('second')
    await second

    expect(onSuccess).toHaveBeenCalledExactlyOnceWith('second')
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)
    expect(execution.data.value).toBe('second')
    expect(execution.hasSucceeded.value).toBe(false)

    rejectFirst(failure)
    await expect(first).resolves.toBeUndefined()

    expect(onFailure).toHaveBeenCalledOnce()
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(failure)
    expect(execution.data.value).toBeUndefined()
    expect(execution.error.value).toBe(failure)
    expect(execution.status.value).toBe(ExecutionStatus.Error)
    expect(execution.pending.value).toBe(false)
    stop()
  })

  it('keeps a command started inside onSuccess pending after the previous completion', async () => {
    let resolveSecond!: (value: string) => void
    const secondResult = new Promise<string>(resolve => { resolveSecond = resolve })
    let secondExecution: Promise<string | undefined> | undefined
    const observedStatuses: ExecutionStatus[] = []
    const execution = createCommandExecution({
      execute: async (index: number) => index === 1 ? 'first' : await secondResult,
    })
    const stop = watchCommandExecution(execution, {
      onSuccess(data) {
        observedStatuses.push(execution.status.value)

        if (data === 'first') {
          secondExecution = execution.execute(2)
        }
      },
    })

    await execution.execute(1)

    expect(observedStatuses).toEqual([ExecutionStatus.Success])
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)

    resolveSecond('second')
    await secondExecution

    expect(observedStatuses).toEqual([
      ExecutionStatus.Success,
      ExecutionStatus.Success,
    ])
    expect(execution.data.value).toBe('second')
    stop()
  })

  it('keeps a retry started inside onFailure pending until the new command finishes', async () => {
    const failure = new TestCommandUseCaseError()
    let resolveRetry!: (value: string) => void
    const retryResult = new Promise<string>((resolve) => {
      resolveRetry = resolve
    })
    let attempts = 0
    let retry: Promise<string | undefined> | undefined
    const observedStatuses: ExecutionStatus[] = []

    const execution = createCommandExecution({
      execute: async () => {
        attempts += 1

        if (attempts === 1) {
          throw failure
        }

        return await retryResult
      },
    })
    const stop = watchCommandExecution(execution, {
      onFailure() {
        observedStatuses.push(execution.status.value)
        retry = execution.execute()
      },
    })

    await execution.execute()

    expect(observedStatuses).toEqual([ExecutionStatus.Error])
    expect(attempts).toBe(2)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)
    expect(execution.pending.value).toBe(true)
    expect(execution.error.value).toBe(failure)
    expect(execution.hasFailed.value).toBe(false)

    resolveRetry('saved')
    await retry

    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(execution.data.value).toBe('saved')
    expect(execution.error.value).toBeUndefined()
    stop()
  })
})
