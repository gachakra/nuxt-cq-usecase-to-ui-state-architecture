<script setup lang="ts">
import { useHead } from '#imports'
import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanRenameForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/components/Button.vue'
import { ButtonVariant } from '~/ui/components/ButtonVariant'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'
import { Toast } from '~/ui/feedback/Toast'
import TravelPlanCard from '~/ui/widgets/TravelPlanCard.vue'


/* ===== Meta ===== */

useHead({
  title: 'Michi — Travel plan prototype',
  meta: [
    {
      name: 'description',
      content: 'Nuxt 4 CQ-separated travel planner architecture prototype.',
    },
  ],
})


/* ===== Inputs ===== */

const planId = TravelPlanId.parse(TravelPlanDemoIds.Naoshima)


/* ===== Dependencies ===== */

const findUseCase = useTravelPlanFindUseCase()
const renameUseCase = useTravelPlanRenameUseCase()
const toast = Toast.use()


/* ===== Command / Query Executions ===== */

const findQuery = createQueryExecution(
  `travel-plan:overview:${planId}`,
  findUseCase,
  () => planId,
  { initial: 'server' },
)

const renameCommand = createCommandExecution(renameUseCase)


/* ===== View Model / Derived State ===== */

const renameForm = ref<TravelPlanRenameForm>(TravelPlanRenameForm.new())
const errorMessage = ref<string | null>(null)

const plan = computed(() => findQuery.data.value)

const isFetching = computed(() => findQuery.isPending.value)
const isSaving = computed(() => renameCommand.isPending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)

const canRefreshPlan = computed(() => !isLoading.value)
const canEditTitle = computed(() => (
  findQuery.isSuccess.value
  && findQuery.hasData.value
  && !isLoading.value
))
const canSaveTitle = computed(() => canEditTitle.value && renameForm.value.title.trim().length > 0)


/* ===== Synchronization / Reactions ===== */

findQuery.watch({
  onDataUpdated(output) {
    renameForm.value = TravelPlanRenameForm.fromPlan(output)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
    focusAlert()
  },
})

renameCommand.watch({
  onSuccess() {
    toast.success('プラン名を保存しました。')
    void refreshPlan()
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
    focusAlert()
  },
})


/* ===== Actions ===== */

async function refreshPlan(): Promise<void> {
  if (!canRefreshPlan.value) {
    return
  }
  errorMessage.value = null

  await findQuery.refresh()
}

async function saveTitle(): Promise<void> {
  if (!canSaveTitle.value) {
    return
  }

  errorMessage.value = null

  await renameCommand.execute(
    planId,
    renameForm.value.title,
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

    <section
      class="workspace"
      aria-labelledby="workspace-title"
      :aria-busy="isLoading"
    >
      <div class="section-heading">
        <div>
          <p class="kicker">YOUR NEXT JOURNEY</p>
          <h2 id="workspace-title">次の旅</h2>
        </div>
        <button class="text-button" type="button" :disabled="!canRefreshPlan" @click="refreshPlan">
          最新の状態を読む
          <span aria-hidden="true">↗</span>
        </button>
      </div>

      <div
        v-if="errorMessage"
        class="message message--error"
        data-message
        role="alert"
        tabindex="-1"
      >
        <span>{{ errorMessage }}</span>
        <Button
          v-if="findQuery.isError.value"
          :variant="ButtonVariant.Secondary"
          :disabled="!canRefreshPlan"
          :busy="isLoading"
          @click="refreshPlan"
        >
          もう一度試す
        </Button>
      </div>

      <div
        v-if="isFetching && !plan"
        class="plan-skeleton"
        aria-live="polite"
      >
        <span>旅程を読み込んでいます…</span>
      </div>

      <LoadingOverlay v-if="plan" :active="isFetching" label="旅行プランを読み込んでいます…">
        <TravelPlanCard
          :plan="plan"
          :form="renameForm"
          :is-saving="isSaving"
          :can-edit-title="canEditTitle"
          :can-save-title="canSaveTitle"
          @update:form="renameForm = $event"
          @save="saveTitle"
        />
      </LoadingOverlay>

      <RouterLink v-if="plan" class="text-button" :to="{ name: 'travel-plan-detail', params: { id: plan.id } }">
        旅行プランの詳細を見る ↗
      </RouterLink>
      <RouterLink class="text-button" :to="{ name: 'travel-plan-list' }">すべての旅行プランを見る ↗</RouterLink>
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
