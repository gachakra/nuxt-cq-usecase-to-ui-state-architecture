import { $fetch } from '#imports'
import { nextTick, onScopeDispose, ref } from 'vue'

import { TravelPlanErrorPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/TravelPlanErrorPresenter'
import { TravelPlanPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/TravelPlanPresenter'
import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { createTravelPlanProvider } from '~/contexts/Travel/kernel/TravelPlan/providers/createTravelPlanProvider'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'

/**
 * Composes the TravelPlan vertical slice for the root index page.
 *
 * Nuxt-aware fetching and reactive execution are introduced here, after the
 * framework-independent repository and UseCases have been composed. Every
 * invocation owns local form and notice state; watchers are disposed with the
 * calling Vue effect scope and are never shared across SSR requests.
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

  const renameForm = ref<TravelPlanRenameForm>(TravelPlanRenameForm.new())
  const notice = ref('')

  const stopQueryWatcher = watchQueryExecution(query, {
    onDataUpdated(plan) {
      renameForm.value = TravelPlanRenameForm.fromOverview(plan)
    },

    onFailure() {
      focusAlert('[data-query-error]')
    },
  })

  const stopCommandWatcher = watchCommandExecution(renameCommand, {
    onSuccess(plan) {

      renameForm.value = TravelPlanRenameForm.fromOverview(plan)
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
    commandError: renameCommand.error,
    isLoading: query.pending,
    isSaving: renameCommand.pending,
    notice,
    plan: query.data,
    query,
    queryError: query.error,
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
