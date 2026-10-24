<script setup lang="ts">
import { definePageMeta, useHead } from '#imports'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/components/Button.vue'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'


/* ===== Meta ===== */

definePageMeta({ name: 'travel-plan-list' })
useHead({ title: '旅行プラン一覧 — Michi' })


/* ===== Query Execution ===== */

const listQuery = createQueryExecution(
  'travel-plan:list',
  useTravelPlanListUseCase(),
  () => undefined,
  { initial: 'server' },
)


/* ===== View / Derived State ===== */

const plans = computed(() => listQuery.data.value)
const errorMessage = ref<string>()

const isPending = computed(() => listQuery.isPending.value)
const isLoading = computed(() => isPending.value && !listQuery.hasData.value)
const isRefreshing = computed(() => isPending.value && listQuery.hasData.value)
const isEmpty = computed(() => listQuery.isSuccess.value && plans.value?.length === 0)

const canRefreshPlans = computed(() => !isPending.value)


/* ===== Synchronization / Reactions ===== */

listQuery.watch({
  onDataUpdated() {
    errorMessage.value = undefined
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})


/* ===== Actions ===== */

async function refreshPlans(): Promise<void> {
  if (!canRefreshPlans.value) {
    return
  }
  errorMessage.value = undefined
  await listQuery.refresh()
}
</script>

<template>
  <div class="page list-page">
    <RouterLink class="text-button" to="/">← 次の旅へ戻る</RouterLink>
    <RouterLink class="text-button" :to="{ name: 'place-list' }">場所の一覧を見る</RouterLink>
    <section class="workspace" aria-labelledby="list-title" :aria-busy="isPending">
      <header class="list-heading">
        <div><p class="kicker">YOUR JOURNEYS</p><h1 id="list-title">旅行プラン一覧</h1></div>
        <RouterLink class="text-button" :to="{ name: 'travel-plan-create' }">新しいプランを作成 ↗</RouterLink>
      </header>
      <div v-if="errorMessage" class="message message--error" role="alert">
        <span>{{ errorMessage }}</span>
        <Button :disabled="!canRefreshPlans" :busy="isPending" @click="refreshPlans">もう一度読み込む</Button>
      </div>
      <p v-if="isLoading" role="status">旅行プランを読み込んでいます…</p>
      <LoadingOverlay :active="isRefreshing" label="一覧を再取得しています…">
        <p v-if="isEmpty" class="empty-message">旅行プランはまだありません。最初の旅を作成してください。</p>
        <ul v-if="plans?.length" class="plan-list" aria-label="旅行プラン">
          <li v-for="plan in plans" :key="plan.id" class="plan-item">
            <span class="status-pill">{{ plan.status === TravelPlanStatus.Ready ? '準備完了' : '下書き' }}</span>
            <h2><RouterLink :to="{ name: 'travel-plan-detail', params: { id: plan.id } }">{{ plan.title }}</RouterLink></h2>
            <p>{{ plan.destination }}</p>
            <p class="plan-dates">{{ plan.startDate }} — {{ plan.endDate }}</p>
          </li>
        </ul>
      </LoadingOverlay>
      <Button :disabled="!canRefreshPlans" :busy="isPending" @click="refreshPlans">最新の状態を読む</Button>
    </section>
  </div>
</template>

<style scoped>
.list-page {
  max-width: 1080px;
  margin: 0 auto;
  padding: 32px 24px 72px;
}

.workspace {
  margin-top: 28px;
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

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 500;
  margin: 8px 0;
}

.kicker, .plan-dates {
  color: var(--ink-soft);
}

.plan-list {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 20px;
}

.plan-item {
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
}

.plan-item h2 {
  font-size: 1.4rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.plan-item a {
  color: var(--moss-dark);
}

.plan-item p {
  overflow-wrap: anywhere;
}

.empty-message {
  padding: 32px 0;
}
</style>
