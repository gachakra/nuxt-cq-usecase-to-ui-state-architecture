import { nextTick, triggerRef } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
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

  it('does not treat triggerRef(status) as a new command success', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async () => 'saved',
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    await execution.execute(undefined)
    triggerRef(execution.status)

    expect(onSuccess).toHaveBeenCalledOnce()
    stop()
  })

  it('emits success for a command whose output is undefined', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async () => undefined,
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    await execution.execute(undefined)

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

    await execution.execute(undefined)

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

    await execution.execute(undefined)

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

  it('reports an explicitly triggered failure again for the same Error instance', async () => {
    const failure = new TestCommandUseCaseError()
    const onFailure = vi.fn()
    const execution = createCommandExecution({
      execute: async () => {
        throw failure
      },
    })
    const stop = watchCommandExecution(execution, { onFailure })

    await execution.execute(undefined)
    triggerRef(execution.error)

    expect(onFailure).toHaveBeenCalledTimes(2)
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(failure)
    expect(onFailure.mock.calls[1]?.[0].cause).toBe(failure)
    stop()
  })
})
