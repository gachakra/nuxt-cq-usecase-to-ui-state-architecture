import { computed, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

describe('watchQueryExecution', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ignores hydrated data and reacts once to a later execution transition', () => {
    const data = ref<string>('hydrated plan')
    const failure = ref<Error>()
    const status = ref(ExecutionStatus.Success)
    const onDataUpdated = vi.fn()
    const onSettled = vi.fn()
    const onStarted = vi.fn()
    const execution: QueryExecution<string, Error, undefined> = {
      clear: () => undefined,
      data,
      error: computed(() => undefined),
      execute: async () => undefined,
      failure,
      pending: computed(() => status.value === ExecutionStatus.Pending),
      refresh: async () => undefined,
      status,
    }
    const stop = watchQueryExecution(execution, {
      onDataUpdated,
      onSettled,
      onStarted,
    })

    expect(onDataUpdated).not.toHaveBeenCalled()

    status.value = ExecutionStatus.Pending
    data.value = 'hydrated plan'
    status.value = ExecutionStatus.Success

    expect(onStarted).toHaveBeenCalledTimes(1)
    expect(onDataUpdated).toHaveBeenCalledTimes(1)
    expect(onDataUpdated).toHaveBeenCalledWith('hydrated plan')
    expect(onSettled).toHaveBeenCalledTimes(1)
    stop()
  })

  it('does not emit UI reactions in the server runtime', () => {
    vi.unstubAllGlobals()

    const status = ref(ExecutionStatus.Idle)
    const onDataUpdated = vi.fn()
    const onStarted = vi.fn()
    const execution: QueryExecution<string, Error, undefined> = {
      clear: () => undefined,
      data: ref<string>(),
      error: computed(() => undefined),
      execute: async () => undefined,
      failure: ref(),
      pending: computed(() => status.value === ExecutionStatus.Pending),
      refresh: async () => undefined,
      status,
    }
    const stop = watchQueryExecution(execution, {
      onDataUpdated,
      onStarted,
    })

    status.value = ExecutionStatus.Pending
    execution.data.value = 'server result'
    status.value = ExecutionStatus.Success

    expect(onStarted).not.toHaveBeenCalled()
    expect(onDataUpdated).not.toHaveBeenCalled()
    stop()
  })

  it('reports the failure from a pending to error transition', () => {
    const failure = new Error('query failed')
    const status = ref(ExecutionStatus.Success)
    const failureRef = ref<Error>()
    const onFailure = vi.fn()
    const onSettled = vi.fn()
    const execution: QueryExecution<string, Error, undefined> = {
      clear: () => undefined,
      data: ref<string>('existing data'),
      error: computed(() => undefined),
      execute: async () => undefined,
      failure: failureRef,
      pending: computed(() => status.value === ExecutionStatus.Pending),
      refresh: async () => undefined,
      status,
    }
    const stop = watchQueryExecution(execution, {
      onFailure,
      onSettled,
    })

    status.value = ExecutionStatus.Pending
    failureRef.value = failure
    status.value = ExecutionStatus.Error

    expect(onFailure).toHaveBeenCalledTimes(1)
    expect(onFailure).toHaveBeenCalledWith(failure)
    expect(onSettled).toHaveBeenCalledTimes(1)
    stop()
  })
})
