import { $fetch } from '#imports'
import { computed, nextTick, onScopeDispose, ref } from 'vue'

import { TravelPlanPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/TravelPlanPresenter'
import type { TravelPlanOverview } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanOverview'
import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { createTravelPlanProvider } from '~/contexts/Travel/kernel/TravelPlan/providers/createTravelPlanProvider'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import {
  createQueryExecution,
  QueryExecutionInitial,
} from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import { UiError } from '~/framework/error/UiError'

/**
 * root index page で TravelPlan vertical slice を composition する。
 *
 * Query / Command Execution は UseCase の Domain / Application Output を変換せず保持する。
 * PageModel は Query data update / Command success を Presentation Boundary として観測し、
 * TravelPlanOverview / TravelPlanRenameForm へ変換する。
 *
 * Query watcher は SSR と client hydration の両方で data synchronization に利用される。
 * 一方、focus のような browser-only UI operation は `focusAlert()` 内で
 * `import.meta.client` guard を行い、watcher 自体には runtime policy を持たせない。
 *
 * 各 invocation が local Presentation state を所有し、watcher は現在の Vue effect scope と
 * ともに dispose されるため SSR request 間で state を共有しない。
 */
export function useIndexPageModel() {

  const provider = createTravelPlanProvider(
    (request, options) => $fetch(request, {
      body: options?.body,
      method: options?.method,
    }),
    'demo',
  )

  const query = createQueryExecution(
    'travel-plan:demo',
    provider.travelPlanFindUseCase,
    provider.buildTravelPlanFindQuery,
    {
      deep: false,
      initial: QueryExecutionInitial.Server,
      lazy: false,
    },
  )

  const renameCommand = createCommandExecution(
    provider.travelPlanRenameUseCase,
  )

  const plan = ref<TravelPlanOverview>()
  const renameForm = ref<TravelPlanRenameForm>(TravelPlanRenameForm.new())
  const notice = ref('')

  const queryError = computed(() => {
    const error = query.error.value

    return error === undefined
      ? undefined
      : UiError.from(error)
  })

  const commandError = computed(() => {
    const error = renameCommand.error.value

    return error === undefined
      ? undefined
      : UiError.from(error)
  })

  const stopQueryWatcher = watchQueryExecution(query, {
    onDataUpdated(output) {

      const overview = TravelPlanPresenter.toOverview(output)
      plan.value = overview
      renameForm.value = TravelPlanRenameForm.fromOverview(overview)
    },

    onFailure() {
      focusAlert('[data-query-error]')
    },
  })

  const stopCommandWatcher = watchCommandExecution(renameCommand, {
    onSuccess(output) {

      const overview = TravelPlanPresenter.toOverview(output)
      plan.value = overview
      renameForm.value = TravelPlanRenameForm.fromOverview(overview)
      notice.value = 'プラン名を保存しました。'
      void query.refresh()
    },

    onFailure() {

      notice.value = ''
      focusAlert('[data-command-error]')
    },
  })

  onScopeDispose(() => {
    stopQueryWatcher()
    stopCommandWatcher()
  })

  async function saveTitle(): Promise<void> {

    notice.value = ''

    await renameCommand.execute(
      TravelPlanRenameForm.toInput(renameForm.value),
    )
  }

  return {
    commandError,
    isLoading: query.pending,
    isSaving: renameCommand.pending,
    notice,
    plan,
    query,
    queryError,
    renameForm,
    saveTitle,
  }
}

function focusAlert(selector: string): void {

  if (!import.meta.client) {
    return
  }

  void nextTick(() => {
    document.querySelector<HTMLElement>(selector)?.focus()
  })
}
