<script setup lang="ts">
import { definePageMeta, useHead } from '#imports'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/components/Button.vue'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'


/* ===== Meta ===== */

definePageMeta({ name: 'place-list' })
useHead({ title: '場所の一覧 — Michi' })


/* ===== Query Execution ===== */

// Detail の候補選択とは key を分け、Page の取得・再試行を独立して所有する。
const listQuery = createQueryExecution(
  'place:list',
  usePlaceListUseCase(),
  () => undefined,
  { initial: 'server' },
)


/* ===== View / Derived State ===== */

const places = computed(() => listQuery.data.value)
const errorMessage = ref<string>()

const isPending = computed(() => listQuery.isPending.value)
const isLoading = computed(() => isPending.value && !listQuery.hasData.value)
const isRefreshing = computed(() => isPending.value && listQuery.hasData.value)
const isEmpty = computed(() => listQuery.isSuccess.value && places.value?.length === 0)

const canRefreshPlaces = computed(() => !isPending.value)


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

async function refreshPlaces(): Promise<void> {
  if (!canRefreshPlaces.value) {
    return
  }
  errorMessage.value = undefined
  await listQuery.refresh()
}
</script>

<template>
  <div class="page place-page">
    <RouterLink class="text-button" :to="{ name: 'travel-plan-list' }">← 旅行プラン一覧へ</RouterLink>
    <section class="workspace" aria-labelledby="place-list-title" :aria-busy="isPending">
      <header>
        <p class="kicker">PLACES TO VISIT</p>
        <h1 id="place-list-title">場所の一覧</h1>
        <p>気になる場所を見つけたら、旅行プランの詳細画面で訪問予定に追加できます。</p>
      </header>
      <div v-if="errorMessage" class="message message--error" role="alert">
        <span>{{ errorMessage }}</span>
        <Button :disabled="!canRefreshPlaces" :busy="isPending" @click="refreshPlaces">場所をもう一度読み込む</Button>
      </div>
      <p v-if="isLoading" role="status">場所を読み込んでいます…</p>
      <LoadingOverlay :active="isRefreshing" label="場所の一覧を再取得しています…">
        <p v-if="isEmpty">登録された場所はまだありません。</p>
        <ul v-if="places?.length" class="place-list" aria-label="登録された場所">
          <li v-for="place in places" :key="place.id">
            <h2>{{ place.name }}</h2>
            <p>{{ place.locality }}</p>
          </li>
        </ul>
      </LoadingOverlay>
      <Button :disabled="!canRefreshPlaces" :busy="isPending" @click="refreshPlaces">場所の一覧を更新</Button>
    </section>
  </div>
</template>

<style scoped>
.place-page {
  max-width: 1000px;
  padding: 32px 0 80px;
}

.workspace {
  margin-top: 28px;
}

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.9rem, 4vw, 2.8rem);
  font-weight: 500;
}

.kicker {
  color: var(--ink-soft);
}

.place-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 16px;
  margin: 24px 0;
}

.place-list li {
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 20px;
  overflow-wrap: anywhere;
}

.place-list h2 {
  margin-top: 0;
  font-size: 1.2rem;
}
</style>
