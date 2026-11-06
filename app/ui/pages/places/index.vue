<script setup lang="ts">
import { definePageMeta, useHead } from '#imports'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { PlaceIllustration } from '~/ui/assets/illustrations/PlaceIllustration'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RefreshButton from '~/ui/parts/RefreshButton.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { RouteName } from '~/ui/support/navigation/RouteName'


/* ===== Meta ===== */

definePageMeta({ name: 'place-list' })
useHead({ title: '場所の一覧 — Michi' })


/* ===== Dependencies ===== */

const toast = Toast.use()
const tracking = useTracking()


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

const isPending = computed(() => listQuery.isPending.value)

const isEmpty = computed(() => listQuery.isSuccess.value && places.value?.length === 0)

const canRefreshPlaces = computed(() => !isPending.value)


/* ===== Synchronization / Reactions ===== */

listQuery.watch({
    onDataUpdated() {
      // 初回のSSR payloadをhydrateして観測した場合も含む。Queryの成功完了ではない。
      if (import.meta.client) {
        tracking.placeListDataObserved()
      }
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
})


/* ===== Actions ===== */

async function refreshPlaces(): Promise<void> {
  if (!canRefreshPlaces.value) {
    return
  }
  await listQuery.refresh()
}
</script>

<template>
  <div class="page place-page">
    <LoadingOverlay :active="isPending" full-screen :label="LoadingLabel.PlaceFetch"/>
    <RouterLink class="ui-nav-link" :to="{ name: RouteName.TravelPlanList }">旅行プラン一覧へ</RouterLink>
    <section
        class="workspace"
        aria-labelledby="place-list-title"
        :aria-busy="isPending"
    >
      <header class="place-heading">
        <div>
          <p class="kicker">PLACES TO VISIT</p>
          <h1 id="place-list-title">場所の一覧</h1>
          <p class="place-heading__description">気になる場所を見つけたら、旅行プランの詳細画面で訪問予定に追加できます。</p>
        </div>
        <RefreshButton
            label="場所の一覧を更新"
            :disabled="!canRefreshPlaces"
            :busy="isPending"
            @click="refreshPlaces"
        />
      </header>
      <div v-if="listQuery.isError.value"
           class="message message--error"
           role="alert"
      >
        <span>場所の一覧を読み込めませんでした。右上の更新ボタンから再試行できます。</span>
      </div>
      <div v-if="isEmpty" class="place-empty">
        <h2>表示できる場所はありません</h2>
        <p>右上の更新ボタンで一覧を再確認できます。旅行の計画は、上の「旅行プラン一覧へ」から続けられます。</p>
      </div>
      <ul v-if="places?.length"
          class="place-list"
          aria-label="登録された場所"
          role="list"
      >
        <li v-for="place in places" :key="place.id" class="place-card">
          <img class="place-card__image"
               :src="PlaceIllustration.forPlaceId(place.id)"
               width="480"
               height="288"
               alt=""
          />
          <div>
            <h2>{{ place.name }}</h2>
            <p>{{ place.locality }}</p>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.place-page {
  max-width: 1000px;
  padding: 32px 0 80px;
}

.place-page > .ui-nav-link { margin-bottom: 24px; }

.workspace { padding: clamp(24px, 5vw, 48px); }

.place-heading {
  align-items: flex-start;
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  justify-content: space-between;
  margin-bottom: 24px;
}

.place-heading > div {
  flex: 1 1 240px;
  min-width: 0;
}

.place-heading > .refresh-button { margin-left: auto; }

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

.place-heading__description {
  color: var(--ink-soft);
  line-height: 1.8;
  margin: 16px 0 0;
  overflow-wrap: anywhere;
}

.place-empty {
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: clamp(20px, 4vw, 32px);
}

.place-empty h2 {
  font-family: 'Noto Serif JP', serif;
  font-size: 1.15rem;
  font-weight: 500;
  margin: 0;
  overflow-wrap: anywhere;
}

.place-empty p {
  color: var(--ink-soft);
  line-height: 1.8;
  margin: 12px 0 0;
  overflow-wrap: anywhere;
}

.place-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 16px;
  margin: 24px 0;
}

.place-card {
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 16px;
  display: grid;
  gap: clamp(12px, 3vw, 28px);
  grid-template-columns: minmax(0, 29%) minmax(0, 1fr);
  overflow-wrap: anywhere;
  padding: 12px;
}

.place-card__image {
  aspect-ratio: 5 / 3;
  border-radius: 10px;
  display: block;
  height: auto;
  object-fit: cover;
  width: 100%;
}

.place-card h2 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.05rem, 2.5vw, 1.4rem);
  margin: 0;
}

.place-card p {
  color: var(--ink-soft);
  font-size: 0.9rem;
  margin: 6px 0 0;
}

@media (max-width: 560px) {
  .workspace { padding: 18px; }
}
</style>
