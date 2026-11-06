<script setup lang="ts">
import { definePageMeta, useHead } from '#imports'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import TravelPlanListCard from '~/ui/components/TravelPlanListCard.vue'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RefreshButton from '~/ui/parts/RefreshButton.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { RouteName } from '~/ui/support/navigation/RouteName'


/* ===== Meta ===== */

definePageMeta({ name: 'travel-plan-list' })
useHead({ title: '旅行プラン一覧 — Michi' })


/* ===== Dependencies ===== */

const toast = Toast.use()
const tracking = useTracking()


/* ===== Query Execution ===== */

const listQuery = createQueryExecution(
    'travel-plan:list',
    useTravelPlanListUseCase(),
    () => undefined,
    { initial: 'server' },
)


/* ===== View / Derived State ===== */

const plans = computed(() => listQuery.data.value)

const isPending = computed(() => listQuery.isPending.value)

const isEmpty = computed(() => listQuery.isSuccess.value && plans.value?.length === 0)

const canRefreshPlans = computed(() => !isPending.value)


/* ===== Synchronization / Reactions ===== */

listQuery.watch({
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
})


/* ===== Actions ===== */

async function refreshPlans(): Promise<void> {
  if (!canRefreshPlans.value) {
    return
  }
  await listQuery.refresh()
}
</script>

<template>
  <div class="page list-page">
    <LoadingOverlay :active="isPending" full-screen :label="LoadingLabel.TravelPlanFetch"/>
    <nav class="list-navigation" aria-label="旅行プラン一覧から移動">
      <RouterLink class="ui-nav-link" :to="{ name: RouteName.Home }">次の旅へ戻る</RouterLink>
      <RouterLink
          class="ui-nav-link"
          :to="{ name: RouteName.PlaceList }"
          @click="tracking.placeListLinkClicked()"
      >場所の一覧を見る</RouterLink>
    </nav>
    <section
        class="workspace"
        aria-labelledby="list-title"
        :aria-busy="isPending"
    >
      <header class="list-heading">
        <div><p class="kicker">YOUR JOURNEYS</p>
          <h1 id="list-title">旅行プラン一覧</h1></div>
        <div class="list-heading__actions">
          <RouterLink class="ui-nav-link" :to="{ name: RouteName.TravelPlanCreate }">
            <span class="ui-nav-link__icon" aria-hidden="true">+</span>
            新しいプランを作成
          </RouterLink>
          <RefreshButton
              label="旅行プラン一覧を更新"
              :disabled="!canRefreshPlans"
              :busy="isPending"
              @click="refreshPlans"
          />
        </div>
      </header>
      <div v-if="listQuery.isError.value"
           class="message message--error"
           role="alert"
      >
        <span>旅行プランの読み込みに失敗しました。右上の更新ボタンから再試行できます。</span>
      </div>
      <p v-if="isEmpty" class="empty-message">旅行プランはまだありません。最初の旅を作成してください。</p>
      <ul v-if="plans?.length"
          class="plan-list"
          aria-label="旅行プラン"
          role="list"
      >
        <TravelPlanListCard v-for="plan in plans" :key="plan.id" :plan="plan"/>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.list-page {
  max-width: 1080px;
  margin: 0 auto;
  padding: 32px 24px 72px;
}

.list-navigation {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.list-navigation a {
  align-items: center;
  display: inline-flex;
  min-height: 44px;
}

.workspace {
  margin-top: 16px;
  padding: clamp(24px, 5vw, 48px);
  background: var(--paper);
  border-radius: 24px;
}

.list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

.list-heading__actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-left: auto;
}

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 500;
  margin: 8px 0;
}

.kicker { color: var(--ink-soft); }

.plan-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 14px;
}

.empty-message { padding: 32px 0; }

@media (max-width: 560px) {
  .list-page { padding-inline: 0; }
  .workspace { padding: 18px; }
}
</style>
