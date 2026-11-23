import { createError } from 'h3'
import {
  computed,
  ref,
  shallowRef,
  triggerRef,
} from 'vue'
import { describe, expect, it, vi } from 'vitest'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'
import { UiError } from '~/framework/error/UiError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { TraceId } from '~/support/Tracing/TraceId'

class TestQueryUseCaseError extends UseCaseError<'QUERY_FAILED'> {

  public constructor() {
    super({
      code:        'QUERY_FAILED',
      message:     'technical query detail',
      traceId:     TraceId.parse('trace-query-123'),
      userMessage: '読み込みに失敗しました。',
    })
  }
}

describe('watchQueryExecution', () => {
  it('initializes presentation state from already hydrated data', () => {
    const data = ref<{ title: string }>({
      title: 'hydrated plan',
    })
    const form = ref({ title: '' })
    const onDataUpdated = vi.fn((editSource: { title: string }) => {
      form.value = {
        title: editSource.title,
      }
    })
    const execution: QueryExecution<{ title: string }> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data,
      error:     ref(),
      execute:   async () => undefined,
      hasData:   computed(() => data.value !== undefined),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => false),
      isSuccess: computed(() => true),
      key:       'travel-plan:hydrated',
      isPending: computed(() => false),
      refresh:   async () => undefined,
      status:    ref(ExecutionStatus.Success),
    }

    const stop = watchQueryExecution(execution, {
      onDataUpdated,
    })

    expect(onDataUpdated).toHaveBeenCalledTimes(1)
    expect(form.value).toEqual({
      title: 'hydrated plan',
    })
    stop()
  })

  it('synchronizes data before status becomes success without requiring isSuccess', () => {
    const data = ref<string>()
    const status = ref<ExecutionStatus>(ExecutionStatus.Pending)
    const execution: QueryExecution<string> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data,
      error:     ref(),
      execute:   async () => undefined,
      hasData:   computed(() => data.value !== undefined),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => status.value === ExecutionStatus.Error),
      isSuccess: computed(() => status.value === ExecutionStatus.Success),
      key:       'travel-plan:data-before-status',
      isPending: computed(() => status.value === ExecutionStatus.Pending),
      refresh:   async () => undefined,
      status,
    }
    const form = ref<string>()
    const onDataUpdated = vi.fn((source: string) => {
      expect(execution.isPending.value).toBe(true)
      expect(execution.hasData.value).toBe(true)
      expect(execution.isSuccess.value).toBe(false)
      form.value = source
    })
    const stop = watchQueryExecution(execution, { onDataUpdated })

    // Nuxt AsyncData と同じく data を先に更新し、status は後から確定する。
    data.value = 'saved plan'
    expect(form.value).toBe('saved plan')

    status.value = ExecutionStatus.Success
    expect(execution.isSuccess.value).toBe(true)
    expect(onDataUpdated).toHaveBeenCalledExactlyOnceWith('saved plan')
    stop()
  })

  it('reports an already present Query error when the watcher is registered', () => {
    const error = ref<Error | undefined>(
        createNormalizedQueryError(new TestQueryUseCaseError()),
    )
    const onFailure = vi.fn()
    const execution: QueryExecution<string> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data:      ref(),
      error,
      execute:   async () => undefined,
      hasData:   computed(() => false),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => true),
      isSuccess: computed(() => false),
      key:       'travel-plan:hydrated-failure',
      isPending: computed(() => false),
      refresh:   async () => undefined,
      status:    ref(ExecutionStatus.Error),
    }

    const stop = watchQueryExecution(execution, { onFailure })

    expect(onFailure).toHaveBeenCalledOnce()
    expect(onFailure.mock.calls[0]?.[0].userMessage)
        .toBe('読み込みに失敗しました。')
    stop()
  })

  it('reports each observed data update including an explicit same-reference trigger', () => {
    const initial = {
      title: 'first',
    }
    const data = shallowRef(initial)
    const onDataUpdated = vi.fn()
    const execution: QueryExecution<{ title: string }> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data,
      error:     ref(),
      execute:   async () => undefined,
      hasData:   computed(() => data.value !== undefined),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => false),
      isSuccess: computed(() => true),
      key:       'travel-plan:updated',
      isPending: computed(() => false),
      refresh:   async () => undefined,
      status:    ref(ExecutionStatus.Success),
    }
    const stop = watchQueryExecution(execution, {
      onDataUpdated,
    })

    data.value = initial
    triggerRef(data)
    data.value = {
      title: 'second',
    }

    expect(onDataUpdated).toHaveBeenCalledTimes(3)
    expect(onDataUpdated).toHaveBeenNthCalledWith(2, initial)
    expect(onDataUpdated).toHaveBeenLastCalledWith({
      title: 'second',
    })
    stop()
  })

  it('preserves safe UseCaseError data through H3 normalization and hydration-like serialization', () => {
    const failure = new TestQueryUseCaseError()
    const boundaryError = createNormalizedQueryError(failure)

    expect(boundaryError.cause).toBe(failure)

    const normalizedError = createError(boundaryError)
    const serializedData = JSON.parse(
        JSON.stringify(normalizedError.data),
    )
    const hydratedError = createError({
      data:    serializedData,
      message: normalizedError.message,
    })

    const uiError = UiError.from(hydratedError)

    expect(uiError).toBeInstanceOf(UiError)
    expect(uiError.message).toBe('読み込みに失敗しました。')
    expect(uiError.userMessage).toBe('読み込みに失敗しました。')
    expect(uiError.code).toBe('QUERY_FAILED')
    expect(uiError.traceId).toBe('trace-query-123')
    expect(uiError.cause).toBe(hydratedError)
  })

  it('converts a normalized Query UseCaseError before invoking onFailure', () => {
    const failure = new TestQueryUseCaseError()
    const error = ref<Error>()
    const onFailure = vi.fn()
    const execution: QueryExecution<string> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data:      ref(),
      error,
      execute:   async () => undefined,
      hasData:   computed(() => false),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => true),
      isSuccess: computed(() => false),
      key:       'travel-plan:failure',
      isPending: computed(() => false),
      refresh:   async () => undefined,
      status:    ref(ExecutionStatus.Error),
    }
    const stop = watchQueryExecution(execution, {
      onFailure,
    })

    error.value = createNormalizedQueryError(failure)

    expect(onFailure).toHaveBeenCalledTimes(1)

    const uiError = onFailure.mock.calls[0]?.[0]
    expect(uiError).toBeInstanceOf(UiError)
    expect(uiError.message).toBe('読み込みに失敗しました。')
    expect(uiError.userMessage).toBe('読み込みに失敗しました。')
    expect(uiError.code).toBe('QUERY_FAILED')
    expect(uiError.traceId).toBe('trace-query-123')
    stop()
  })

  it('reports an explicitly triggered failure again for the same Error instance', () => {
    const failure = new TestQueryUseCaseError()
    const normalizedError = createNormalizedQueryError(failure)
    const error = shallowRef<Error>()
    const onFailure = vi.fn()
    const execution: QueryExecution<string> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data:      ref(),
      error,
      execute:   async () => undefined,
      hasData:   computed(() => false),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => true),
      isSuccess: computed(() => false),
      key:       'travel-plan:repeated-failure',
      isPending: computed(() => false),
      refresh:   async () => undefined,
      status:    ref(ExecutionStatus.Error),
    }
    const stop = watchQueryExecution(execution, {
      onFailure,
    })

    error.value = normalizedError
    triggerRef(error)

    expect(onFailure).toHaveBeenCalledTimes(2)
    expect(onFailure.mock.calls[0]?.[0].cause).toBe(normalizedError)
    expect(onFailure.mock.calls[1]?.[0].cause).toBe(normalizedError)
    stop()
  })

  it('does not expose an unexpected Query Error message to the UI', () => {
    const error = ref<Error>()
    const onFailure = vi.fn()
    const execution: QueryExecution<string> = {
      watch:     watcher => watchQueryExecution(execution, watcher),
      clear:     () => undefined,
      data:      ref(),
      error,
      execute:   async () => undefined,
      hasData:   computed(() => false),
      isIdle:    computed(() => false),
      uiError:        computed(() => undefined),
      uiErrorMessage: computed(() => undefined),
      isError:   computed(() => true),
      isSuccess: computed(() => false),
      key:       'travel-plan:unexpected-failure',
      isPending: computed(() => false),
      refresh:   async () => undefined,
      status:    ref(ExecutionStatus.Error),
    }
    const stop = watchQueryExecution(execution, {
      onFailure,
    })

    const failure = new Error('sensitive technical detail')
    error.value = createNormalizedQueryError(failure)

    const uiError = onFailure.mock.calls[0]?.[0]
    expect(uiError.message).toBe('予期しないエラーが発生しました。')
    expect(uiError.userMessage).toBe('予期しないエラーが発生しました。')
    expect(uiError.cause).toBe(error.value)
    stop()
  })
})

function createNormalizedQueryError(
    error: unknown,
): ReturnType<typeof createError> {
  if (error instanceof UseCaseError) {
    return createError({
      cause:   error,
      data:    UseCaseErrorPayload.from(error),
      message: 'QueryUseCase execution failed.',
    })
  }

  return createError({
    cause:   error,
    message: 'QueryUseCase execution failed.',
  })
}
