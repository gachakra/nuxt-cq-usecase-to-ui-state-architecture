<script setup lang="ts">
import { definePageMeta, useHead, useRoute } from '#imports'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/components/Button.vue'
import { ButtonVariant } from '~/ui/components/ButtonVariant'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'
import TravelPlanDetails from '~/ui/widgets/TravelPlanDetails.vue'
import TravelPlanVisits from '~/ui/widgets/TravelPlanVisits.vue'
import { Toast } from '~/ui/feedback/Toast'

/**
 * Route parameter が変わった場合も、新しい ID の Query を持つ Page instance を構築する。
 * 他画面と Query lifecycle を共有しないため、Detail 固有の key を使用する。
 */
definePageMeta({
  name: 'travel-plan-detail',
  key: route => `travel-plan:detail:${String(route.params.id)}`,
  validate: route => TravelPlanId.isValid(route.params.id),
})

useHead({ title: '旅行プラン詳細 — Michi' })


/* ===== Inputs ===== */

const planId = TravelPlanId.parse(useRoute().params.id as string)


/* ===== Dependencies ===== */

const toast = Toast.use()


/* ===== Query Execution ===== */

const planQuery = createQueryExecution(
  `travel-plan:detail:${planId}`,
  useTravelPlanFindUseCase(),
  () => planId,
  { initial: 'server' },
)


/* ===== View / Derived State ===== */

const plan = computed(() => planQuery.data.value)
const errorMessage = ref<string>()

const isPlanPending = computed(() => planQuery.isPending.value)
const isPlanReady = computed(() => planQuery.isSuccess.value)
const isInitialLoading = computed(() => isPlanPending.value && !planQuery.hasData.value)
const isRefreshing = computed(() => isPlanPending.value && planQuery.hasData.value)

const canRefreshPlan = computed(() => !isPlanPending.value)


/* ===== Synchronization / Reactions ===== */

planQuery.watch({
  onDataUpdated() {
    errorMessage.value = undefined
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})


/* ===== Actions ===== */

async function refreshPlan(): Promise<void> {
  if (!canRefreshPlan.value) {
    return
  }
  errorMessage.value = undefined
  await planQuery.refresh()
}

function notifyVisitAdded(): void {
  toast.success('訪問予定に追加しました。')
  void refreshPlan()
}

function notifyVisitRemoved(): void {
  toast.success('訪問予定から削除しました。')
  void refreshPlan()
}
</script>

<template>
  <div class="page detail-page">
    <RouterLink class="text-button" to="/">← 次の旅へ戻る</RouterLink>
    <RouterLink class="text-button" :to="{ name: 'travel-plan-list' }">旅行プラン一覧へ</RouterLink>

    <section class="workspace" aria-labelledby="detail-page-title" :aria-busy="isPlanPending">
      <header class="detail-page__heading">
        <div>
          <p class="kicker">YOUR JOURNEY</p>
          <h1 id="detail-page-title">旅行プラン詳細</h1>
        </div>
        <RouterLink
          v-if="plan && isPlanReady"
          class="detail-page__edit-link"
          :to="{ name: 'travel-plan-edit', params: { id: plan.id } }"
        >
          編集する <span aria-hidden="true">↗</span>
        </RouterLink>
      </header>

      <div v-if="errorMessage" class="message message--error" role="alert">
        <span>{{ errorMessage }}</span>
        <Button
          :variant="ButtonVariant.Secondary"
          :disabled="!canRefreshPlan"
          :busy="isPlanPending"
          @click="refreshPlan"
        >
          もう一度読み込む
        </Button>
      </div>

      <div v-if="isInitialLoading" class="detail-page__loading" role="status">
        旅行プランを読み込んでいます…
      </div>

      <LoadingOverlay
        v-if="plan"
        :active="isRefreshing"
        label="旅行プランを再取得しています…"
      >
        <TravelPlanDetails :plan="plan">
          <template #visits>
            <TravelPlanVisits
              :plan-id="planId"
              :places-query-key="`travel-plan:detail:places:${planId}`"
              :visits="plan.visits"
              :disabled="!isPlanReady"
              @added="notifyVisitAdded"
              @removed="notifyVisitRemoved"
              @refresh="refreshPlan"
            />
          </template>
        </TravelPlanDetails>
      </LoadingOverlay>

      <div v-if="plan" class="detail-page__footer">
        <Button
          :variant="ButtonVariant.Secondary"
          :disabled="!canRefreshPlan"
          :busy="isPlanPending"
          @click="refreshPlan"
        >
          最新の状態を読む
        </Button>
      </div>
    </section>

  </div>
</template>

<style scoped>
.detail-page {
  max-width: 1000px;
  padding: 32px 0 80px;
}

.detail-page > a {
  display: inline-block;
  margin-bottom: 24px;
}

.detail-page__heading {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  justify-content: space-between;
  margin-bottom: 32px;
}

.detail-page__heading .kicker {
  margin-bottom: 8px;
}

.detail-page__heading h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.9rem, 4vw, 2.8rem);
  font-weight: 500;
  margin: 0;
}

.detail-page__edit-link {
  background: var(--ink);
  border-radius: 10px;
  color: white;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 14px 20px;
}

.detail-page__edit-link:hover {
  background: var(--moss-dark);
}

.detail-page__loading {
  background: var(--paper-deep);
  border-radius: 16px;
  color: var(--ink-soft);
  padding: 90px 24px;
  text-align: center;
}

.detail-page__footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 24px;
}

</style>
