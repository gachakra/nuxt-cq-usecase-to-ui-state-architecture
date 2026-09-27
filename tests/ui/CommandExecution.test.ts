import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

describe('createCommandExecution', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('projects a successful command into reactive execution state', async () => {
    const onSuccess = vi.fn()
    const execution = createCommandExecution(
      {
        execute: async (input: number) => input * 2,
      },
      {
        present: output => `result:${output}`,
      },
    )
    const stop = watchCommandExecution(execution, { onSuccess })

    const pending = execution.execute(21)
    expect(execution.pending.value).toBe(true)
    expect(execution.status.value).toBe(ExecutionStatus.Pending)

    await pending
    await nextTick()

    expect(execution.data.value).toBe('result:42')
    expect(execution.pending.value).toBe(false)
    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onSuccess).toHaveBeenCalledWith('result:42')
    stop()
  })

  it('emits a success transition for a command with no result value', async () => {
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

  it('does not emit UI reactions in the server runtime', async () => {
    vi.unstubAllGlobals()

    const onSuccess = vi.fn()
    const execution = createCommandExecution({
      execute: async () => 'server result',
    })
    const stop = watchCommandExecution(execution, { onSuccess })

    await execution.execute(undefined)

    expect(execution.status.value).toBe(ExecutionStatus.Success)
    expect(onSuccess).not.toHaveBeenCalled()
    stop()
  })

  it('keeps traceable failure separate from its UI projection', async () => {
    const failure = Object.assign(new Error('technical detail'), {
      code: 'SAVE_FAILED',
      traceId: 'trace-456',
    })
    const execution = createCommandExecution(
      {
        execute: async () => {
          throw failure
        },
      },
      {
        presentError: (error: typeof failure) => ({
          message: '保存できませんでした。',
          retryable: true,
          traceId: error.traceId,
        }),
      },
    )

    await execution.execute(undefined)

    expect(execution.failure.value).toBe(failure)
    expect(execution.error.value).toEqual({
      message: '保存できませんでした。',
      retryable: true,
      traceId: 'trace-456',
    })
    expect(execution.status.value).toBe(ExecutionStatus.Error)
  })
})
