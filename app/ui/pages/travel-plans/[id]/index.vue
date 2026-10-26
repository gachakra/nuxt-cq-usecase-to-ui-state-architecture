<script setup lang="ts">
import { definePageMeta, useHead, useRoute } from '#imports'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanDetailOverview } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanDetailOverview'
import TravelPlanDetails from '~/ui/components/TravelPlanDetails.vue'
import TravelPlanVisits from '~/ui/components/TravelPlanVisits.vue'
import { RouteName } from '~/ui/navigation/RouteName'
import { useTravelPlanDetailPageModel } from '~/ui/pages/travel-plans/[id]/useTravelPlanDetailPageModel'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RefreshButton from '~/ui/parts/RefreshButton.vue'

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


/* ===== Page Orchestration ===== */

const {
  planQuery,
  placeQuery,

  visitPlaces,
  availablePlaces,
  hasUnknownPlace,
  canDisplayVisits,

  isTravelPlanDetailPending,

  canEditVisits,
  canRetryPlaces,
  canAddVisit,
  canRemoveVisit,

  refreshPlan,
  retryPlaces,
  addVisit,
  removeVisit,
} = useTravelPlanDetailPageModel(planId)


/* ===== View / Derived State ===== */

const plan = computed(() => planQuery.data.value)
const overview = computed(() => TravelPlanDetailOverview.from(planQuery.data.value))
</script>

<template>
  <div class="page detail-page">
    <!-- 操作領域が Loading 中でも、他の画面へ移動できる。 -->
    <RouterLink class="text-button" :to="{ name: RouteName.Home }">← 次の旅へ戻る</RouterLink>
    <RouterLink class="text-button" :to="{ name: RouteName.TravelPlanList }">旅行プラン一覧へ</RouterLink>
    <RouterLink class="text-button" :to="{ name: RouteName.PlaceList }">場所の一覧を見る</RouterLink>

    <LoadingOverlay
      class="detail-page__content"
      :active="isTravelPlanDetailPending"
      label="旅行プランを読み込んでいます…"
    >
      <section class="workspace" aria-labelledby="detail-page-title">
        <header class="detail-page__heading">
          <div>
            <p class="kicker">YOUR JOURNEY</p>
            <h1 id="detail-page-title">旅行プラン詳細</h1>
          </div>
          <div class="detail-page__actions">
            <RouterLink
              v-if="plan && planQuery.isSuccess.value"
              class="detail-page__edit-link"
              :to="{ name: RouteName.TravelPlanEdit, params: { id: plan.id } }"
            >
              編集する <span aria-hidden="true">↗</span>
            </RouterLink>
            <RefreshButton
              label="旅行プランを更新"
              :disabled="isTravelPlanDetailPending"
              :busy="planQuery.isPending.value"
              @click="refreshPlan"
            />
          </div>
        </header>

        <div v-if="planQuery.isError.value" class="message message--error" role="alert">
          <span>旅行プランの読み込みに失敗しました。表示を復旧するには右上の更新ボタンから再試行してください。</span>
        </div>

        <TravelPlanDetails :overview="overview" />

        <TravelPlanVisits
          :visit-places="visitPlaces"
          :available-places="availablePlaces"
          :can-display-visits="canDisplayVisits"
          :has-place-error="placeQuery.isError.value"
          :has-unknown-place="hasUnknownPlace"
          :can-edit-visits="canEditVisits"
          :can-retry-places="canRetryPlaces"
          :can-add-visit="canAddVisit"
          :can-remove-visit="canRemoveVisit"
          :add-visit="addVisit"
          :remove-visit="removeVisit"
          :retry-places="retryPlaces"
        />
      </section>
    </LoadingOverlay>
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

.detail-page__content {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: clamp(24px, 5vw, 48px);
}

</style>
