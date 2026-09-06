import { computed, nextTick, onScopeDispose, ref } from 'vue'
import { createTravelPlanProvider } from '~/contexts/Travel/kernel/TravelPlan/providers/create-travel-plan-provider'
import { TravelPlanErrorPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/travel-plan-error-presenter'
import { TravelPlanPresenter } from '~/contexts/Travel/kernel/TravelPlan/presentation/presenters/travel-plan-presenter'
import { createCommandExecution } from '~/ui/execution/command/create-command-execution'
import { watchCommandExecution } from '~/ui/execution/command/watch-command-execution'
import { createQueryExecution } from '~/ui/execution/query/create-query-execution'
import { watchQueryExecution } from '~/ui/execution/query/watch-query-execution'

export function useTravelPlannerPageModel() {
  const provider = createTravelPlanProvider(
    (request, options) => $fetch(request, {
      body: options?.body,
      method: options?.method,
    }),
    'demo',
  )

  const query = createQueryExecution(
    provider.getTravelPlanQueryUseCase,
    {
      key: 'travel-plan:demo',
      server: true,
      lazy: false,
      present: TravelPlanPresenter.toOverview,
      presentError: TravelPlanErrorPresenter.toUiError,
    },
  )

  const renameCommand = createCommandExecution(
    provider.renameTravelPlanCommandUseCase,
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

