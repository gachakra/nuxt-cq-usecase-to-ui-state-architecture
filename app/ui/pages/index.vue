<script setup lang="ts">
import { useHead } from '#imports'
import { nextTick, ref } from 'vue'

import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { useTravelPlanFindUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import {
  createQueryExecution,
  QueryExecutionInitial,
} from '~/framework/cq-execution/query/createQueryExecution'
import { watchQueryExecution } from '~/framework/cq-execution/query/watchQueryExecution'
import AppButton from '~/ui/components/AppButton.vue'
import { AppButtonVariant } from '~/ui/components/AppButtonVariant'
import TravelPlanCard from '~/ui/widgets/TravelPlanCard.vue'

const PageMessageType = {
  Error: 'error',
  Success: 'success',
} as const

const PageMessageSource = {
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

useHead({
  title: 'Michi — Travel plan prototype',
  meta: [
    {
      name: 'description',
      content: 'Nuxt 4 CQ-separated travel planner architecture prototype.',
    },
  ],
})

const planId = TravelPlanId.parse('demo')
const findUseCase = useTravelPlanFindUseCase()
const renameUseCase = useTravelPlanRenameUseCase()

const query = createQueryExecution(
  `travel-plan:${planId}`,
  findUseCase,
  () => ({ planId }),
  {
    deep: false,
    initial: QueryExecutionInitial.Server,
    lazy: false,
  },
)

const renameCommand = createCommandExecution(
  renameUseCase,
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

    focusAlert()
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
    focusAlert()
  },
})

async function saveTitle(): Promise<void> {

  message.value = null

  await renameCommand.execute(
    TravelPlanRenameForm.toInput(renameForm.value, planId),
  )
}

function focusAlert(): void {

  if (!import.meta.client) {
    return
  }

  void nextTick(() => {
    document.querySelector<HTMLElement>('[data-message]')?.focus()
  })
}
</script>

<template>
  <div class="page">
    <section class="hero">
      <div class="hero__copy">
        <p class="kicker">PLAN LESS. FEEL MORE.</p>
        <h1>旅の輪郭を、<br><em>ゆっくり描く。</em></h1>
        <p class="hero__lead">
          まだ名前のない旅を、ひとつずつ形にするための小さなプロトタイプ。
          いまは旅行プランを題材に、CQ と UI state の境界を検証しています。
        </p>
      </div>

      <aside class="architecture-note">
        <span>01</span>
        <p>UseCase は命令的<br>Execution は reactive<br>UI は宣言的</p>
      </aside>
    </section>

    <section class="workspace" aria-labelledby="workspace-title">
      <div class="section-heading">
        <div>
          <p class="kicker">YOUR NEXT JOURNEY</p>
          <h2 id="workspace-title">次の旅</h2>
        </div>
        <button class="text-button" type="button" @click="query.refresh">
          最新の状態を読む
          <span aria-hidden="true">↗</span>
        </button>
      </div>

      <div
        v-if="message"
        :class="[
          'message',
          `message--${message.type}`,
        ]"
        data-message
        :role="message.type === PageMessageType.Error
          ? 'alert'
          : 'status'"
        :tabindex="message.type === PageMessageType.Error
          ? -1
          : undefined"
      >
        <span
          v-if="message.type === PageMessageType.Success"
          class="message__icon"
          aria-hidden="true"
        >
          ✓
        </span>
        <span>{{ message.text }}</span>
        <AppButton
          v-if="message.type === PageMessageType.Error
            && message.source === PageMessageSource.Query
            && query.data.value === undefined"
          :variant="AppButtonVariant.Secondary"
          @click="query.refresh"
        >
          もう一度試す
        </AppButton>
      </div>

      <div
        v-if="query.pending.value && query.data.value === undefined"
        class="plan-skeleton"
        aria-live="polite"
      >
        <span>旅程を読み込んでいます…</span>
      </div>

      <TravelPlanCard
        v-else-if="query.data.value"
        :plan="query.data.value"
        :form="renameForm"
        :is-saving="renameCommand.pending.value"
        @update:form="renameForm = $event"
        @save="saveTitle"
      />
    </section>

    <section class="flow-strip" aria-label="Architecture flow">
      <span>Query UseCase</span>
      <i aria-hidden="true">→</i>
      <span>AsyncData</span>
      <i aria-hidden="true">→</i>
      <span>Reactive State</span>
      <i aria-hidden="true">→</i>
      <span>Declarative UI</span>
    </section>
  </div>
</template>
