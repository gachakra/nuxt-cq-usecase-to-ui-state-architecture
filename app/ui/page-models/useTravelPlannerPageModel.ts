import { $fetch } from '#imports'
import { nextTick, onScopeDispose, ref } from 'vue'

import { TravelPlanErrorPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/TravelPlanErrorPresenter'
import { TravelPlanPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/TravelPlanPresenter'
import { createTravelPlanProvider } from '~/contexts/Travel/kernel/TravelPlan/providers/createTravelPlanProvider'
import { createCommandExecution } from '~/ui/execution/command/createCommandExecution'
import { watchCommandExecution } from '~/ui/execution/command/watchCommandExecution'
import { createQueryExecution } from '~/ui/execution/query/createQueryExecution'
import { watchQueryExecution } from '~/ui/execution/query/watchQueryExecution'

/**
 * Composes the TravelPlan vertical slice into state consumed by index.vue.
 *
 * Nuxt-aware fetching and reactive execution are introduced here, after the
 * framework-independent repository and UseCases have been composed.
 */
export function useTravelPlannerPageModel() {
  const provider = createTravelPlanProvider(
    (request, options) => $fetch(request, {
      body: options?.body,
      method: options?.method,
    }),
    'demo',
  )

  const query = createQueryExecution(
    provider.travelPlanFindUseCase,
    {
      key: 'travel-plan:demo',
      server: true,
      lazy: false,
      present: TravelPlanPresenter.toOverview,
      presentError: TravelPlanErrorPresenter.toUiError,
    },
  )

  const renameCommand = createCommandExecution(
    provider.travelPlanRenameUseCase,
    {
      present: TravelPlanPresenter.toOverview,
      presentError: TravelPlanErrorPresenter.toUiError,
    },
  )

  const draftTitle = ref('')
  const notice = ref('')

  const stopQueryWatcher = watchQueryExecution(query, {
    onDataUpdated(plan) {
      draftTitle.value = plan.title
    },
    onFailure() {
      focusAlert('[data-query-error]')
    },
  })

  const stopCommandWatcher = watchCommandExecution(renameCommand, {
    onSuccess(plan) {
      draftTitle.value = plan.title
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
    await renameCommand.execute({
      title: draftTitle.value,
    })
  }

  return {
    commandError: renameCommand.error,
    draftTitle,
    isLoading: query.pending,
    isSaving: renameCommand.pending,
    notice,
    plan: query.data,
    query,
    queryError: query.error,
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
