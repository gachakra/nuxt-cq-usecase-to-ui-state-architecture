<script setup lang="ts">
import { useHead } from '#imports'
import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanRenameForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { RouteName } from '~/ui/support/navigation/RouteName'
import TravelPlanCard from '~/ui/components/TravelPlanCard.vue'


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

const plan = computed(() => findQuery.data.value)

const isFetching = computed(() => findQuery.isPending.value)
const isSaving = computed(() => renameCommand.isPending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)

const loadingLabel = computed(() => {
  const states = [
    { label: LoadingLabel.TravelPlanRename, active: renameCommand.isPending.value },
    { label: LoadingLabel.TravelPlanFetch, active: findQuery.isPending.value },
  ]

  return states.find(state => state.active)?.label ?? LoadingLabel.Default
})

const canRetryPlan = computed(() => findQuery.isError.value && !isSaving.value)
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
    if (import.meta.client) {
      toast.error(error)
    }
  },
})

renameCommand.watch({
  onSuccess() {
    toast.success('プラン名を保存しました。')
    void findQuery.refresh()
  },
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})


/* ===== Actions ===== */

async function retryPlan(): Promise<void> {
  if (!canRetryPlan.value) {
    return
  }
  await findQuery.refresh()
}

async function saveTitle(): Promise<void> {
  if (!canSaveTitle.value) {
    return
  }

  await renameCommand.execute(
    planId,
    renameForm.value.title,
  )
}
</script>

<template>
  <div class="page">
    <LoadingOverlay
      :active="isLoading"
      full-screen
      :label="loadingLabel"
    />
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
      </div>

      <div
        v-if="findQuery.isError.value"
        class="message message--error"
        role="alert"
      >
        <span>旅行プランの読み込みに失敗しました。</span>
        <Button
          :variant="ButtonVariant.Secondary"
          :disabled="!canRetryPlan"
          @click="retryPlan"
        >
          もう一度試す
        </Button>
      </div>

      <div
        v-if="isFetching && !plan"
        class="plan-skeleton"
        aria-hidden="true"
      />

      <TravelPlanCard
        v-if="plan"
        :plan="plan"
        :form="renameForm"
        :is-saving="isSaving"
        :can-edit-title="canEditTitle"
        :can-save-title="canSaveTitle"
        @update:form="renameForm = $event"
        @save="saveTitle"
      />

      <RouterLink v-if="plan" class="text-button" :to="{ name: RouteName.TravelPlanDetail, params: { id: plan.id } }">
        旅行プランの詳細を見る ↗
      </RouterLink>
      <RouterLink class="text-button" :to="{ name: RouteName.TravelPlanList }">すべての旅行プランを見る ↗</RouterLink>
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
