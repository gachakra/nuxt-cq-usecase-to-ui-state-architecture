<script setup lang="ts">
import { definePageMeta, useHead, useRoute } from '#imports'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'
import RefreshButton from '~/ui/components/RefreshButton.vue'
import TravelPlanDetails from '~/ui/widgets/TravelPlanDetails.vue'
import TravelPlanVisits from '~/ui/widgets/TravelPlanVisits.vue'
import { Toast } from '~/ui/feedback/Toast'
import { RouteName } from '~/ui/navigation/RouteName'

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

const isPlanPending = computed(() => planQuery.isPending.value)
const isPlanReady = computed(() => planQuery.isSuccess.value)
const isInitialLoading = computed(() => isPlanPending.value && !planQuery.hasData.value)
const isRefreshing = computed(() => isPlanPending.value && planQuery.hasData.value)

const canRefreshPlan = computed(() => !isPlanPending.value)


/* ===== Synchronization / Reactions ===== */

planQuery.watch({
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})


/* ===== Actions ===== */

async function refreshPlan(): Promise<void> {
  if (!canRefreshPlan.value) {
    return
  }
  await planQuery.refresh()
}

function notifyVisitAdded(): void {
  toast.success('訪問予定に追加しました。')
  // 保存後の必須同期は pending guard で捨てない。Nuxt の dedupe: cancel に旧 GET を委ねる。
  void planQuery.refresh()
}

function notifyVisitRemoved(): void {
  toast.success('訪問予定から削除しました。')
  void planQuery.refresh()
}
</script>

<template>
  <div class="page detail-page">
    <RouterLink class="text-button" :to="{ name: RouteName.Home }">← 次の旅へ戻る</RouterLink>
    <RouterLink class="text-button" :to="{ name: RouteName.TravelPlanList }">旅行プラン一覧へ</RouterLink>

    <section class="workspace" aria-labelledby="detail-page-title" :aria-busy="isPlanPending">
      <header class="detail-page__heading">
        <div>
          <p class="kicker">YOUR JOURNEY</p>
          <h1 id="detail-page-title">旅行プラン詳細</h1>
        </div>
        <div class="detail-page__actions">
          <RouterLink
            v-if="plan && isPlanReady"
            class="detail-page__edit-link"
            :to="{ name: RouteName.TravelPlanEdit, params: { id: plan.id } }"
          >
            編集する <span aria-hidden="true">↗</span>
          </RouterLink>
          <RefreshButton label="旅行プランを更新" :disabled="!canRefreshPlan" :busy="isPlanPending" @click="refreshPlan" />
        </div>
      </header>

      <div v-if="planQuery.isError.value" class="message message--error" role="alert">
        <span>旅行プランの読み込みに失敗しました。表示を復旧するには右上の更新ボタンから再試行してください。</span>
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
            />
          </template>
        </TravelPlanDetails>
      </LoadingOverlay>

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

.detail-page__actions {
  align-items: center;
  display: flex;
  gap: 16px;
  margin-left: auto;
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

</style>
