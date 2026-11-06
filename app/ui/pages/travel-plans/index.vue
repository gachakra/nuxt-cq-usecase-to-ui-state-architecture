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
        <div>
          <p class="kicker">YOUR JOURNEYS</p>
          <h1 id="list-title">旅行プラン一覧</h1>
        </div>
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
  max-width: 1000px;
  margin: 0 auto;
  padding: 32px 0 80px;
}

.list-navigation {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 24px;
}

.list-navigation a {
  align-items: center;
  display: inline-flex;
  min-height: 44px;
}

.workspace {
  padding: clamp(24px, 5vw, 48px);
  background: var(--paper);
  border-radius: 24px;
}

.list-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}

.list-heading > div:first-child {
  flex: 1 1 240px;
  min-width: 0;
}

.list-heading__actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
  margin-left: auto;
  max-width: 100%;
}

.list-heading__actions .ui-nav-link {
  max-width: 100%;
  overflow-wrap: anywhere;
}

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.9rem, 4vw, 2.8rem);
  font-weight: 500;
  margin: 0;
  overflow-wrap: anywhere;
}

.kicker {
  color: var(--ink-soft);
  margin-bottom: 8px;
}

.plan-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 14px;
}

.empty-message { padding: 32px 0; }

@media (max-width: 560px) {
  .workspace { padding: 18px; }
}
</style>
