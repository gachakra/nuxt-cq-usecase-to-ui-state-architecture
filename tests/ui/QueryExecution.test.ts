import { computed, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import type { QueryExecution } from '~/framework/cq-execution/query/QueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { ExecutionStatus } from '~/framework/cq-execution/shared/ExecutionStatus'

describe('watchQueryExecution', () => {
  it('synchronizes query data before the next render cycle', () => {
    const data = ref<string>()
    const onDataUpdated = vi.fn()
    const execution: QueryExecution<string, Error, undefined> = {
      clear: () => undefined,
      data,
      error: computed(() => undefined),
      execute: async () => undefined,
      failure: ref(),
      pending: ref(false),
      refresh: async () => undefined,
      status: ref(ExecutionStatus.Idle),
    }
    const stop = watchQueryExecution(execution, { onDataUpdated })

    data.value = 'loaded plan'

    expect(onDataUpdated).toHaveBeenCalledWith('loaded plan')
    stop()
  })
})
