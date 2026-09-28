import { $fetch } from '#imports'
import { nextTick, ref } from 'vue'

import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { createTravelPlanProvider } from '~/contexts/Travel/kernel/TravelPlan/providers/createTravelPlanProvider'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import {
  createQueryExecution,
  QueryExecutionInitial,
} from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'

export const PageMessageType = {
  Error: 'error',
  Success: 'success',
} as const

export const PageMessageSource = {
  Command: 'command',
  Query: 'query',
} as const

type PageMessageType = typeof PageMessageType[
  keyof typeof PageMessageType
]

type PageMessageSource = typeof PageMessageSource[
  keyof typeof PageMessageSource
]

interface PageMessage {

  readonly source: PageMessageSource

  readonly text: string

  readonly type: PageMessageType
}

/**
 * root index page で TravelPlan vertical slice を composition する。
 *
 * QueryExecution.data は current read state として UI が直接利用する。
 * PageModel は Query data update を観測して editable な TravelPlanRenameForm を同期し、
 * Query / Command の結果を page-owned message lifecycle へ投影する。
 *
 * Query watcher は SSR と client hydration の両方で data synchronization に利用される。
 * 一方、focus のような browser-only UI operation は `focusAlert()` 内で
 * `import.meta.client` guard を行い、watcher 自体には runtime policy を持たせない。
 *
 * 各 invocation が local Presentation state を所有する。同期的に登録した watcher は
 * 現在の Vue effect scope とともに dispose されるため SSR request 間で state を共有しない。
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

  const renameForm = ref<TravelPlanRenameForm>(TravelPlanRenameForm.new())
  const message = ref<PageMessage | null>(null)

  watchQueryExecution(query, {
    onDataUpdated(output) {

      renameForm.value = TravelPlanRenameForm.fromTravelPlan(output)

      if (
        message.value?.source === PageMessageSource.Query
        && message.value.type === PageMessageType.Error
      ) {
        message.value = null
      }
    },

    onFailure(error) {

      message.value = {
        source: PageMessageSource.Query,
        text: error.userMessage,
        type: PageMessageType.Error,
      }

      focusAlert('[data-message]')
    },
  })

  watchCommandExecution(renameCommand, {
    onSuccess() {

      message.value = {
        source: PageMessageSource.Command,
        text: 'プラン名を保存しました。',
        type: PageMessageType.Success,
      }
      void query.refresh()
    },

    onFailure(error) {

      message.value = {
        source: PageMessageSource.Command,
        text: error.userMessage,
        type: PageMessageType.Error,
      }
      focusAlert('[data-message]')
    },
  })

  async function saveTitle(): Promise<void> {

    message.value = null

    await renameCommand.execute(
      TravelPlanRenameForm.toInput(renameForm.value),
    )
  }

  return {
    isLoading: query.pending,
    isSaving: renameCommand.pending,
    message,
    query,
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
