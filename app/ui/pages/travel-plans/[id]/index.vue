<script setup lang="ts">
import { definePageMeta, useHead, useRoute } from '#imports'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanDetailOverview } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanDetailOverview'
import TravelPlanDetails from '~/ui/components/TravelPlanDetails.vue'
import TravelPlanVisits from '~/ui/components/TravelPlanVisits.vue'
import { RouteName } from '~/ui/support/navigation/RouteName'
import { useTravelPlanDetailPageModel } from '~/ui/pages/travel-plans/[id]/useTravelPlanDetailPageModel'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RefreshButton from '~/ui/parts/RefreshButton.vue'

/**
 * Route parameter が変わった場合も、新しい ID の Query を持つ Page instance を構築する。
 * 他画面と Query lifecycle を共有しないため、Detail 固有の key を使用する。
 */
definePageMeta({
    name:     'travel-plan-detail',
    key:      route => `travel-plan:detail:${String(route.params.id)}`,
    validate: route => TravelPlanId.isValid(route.params.id),
})

useHead({ title: '旅行プラン詳細 — Michi' })


/* ===== Inputs ===== */

const planId = TravelPlanId.parse(useRoute().params.id as string)


/* ===== Page Orchestration ===== */

const {
  planQuery,
  placeQuery,

  availablePlacesToAdd,

  isTravelPlanDetailPending,
  loadingLabel,

  canAddVisits,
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


/* ===== Recovery Focus ===== */

const detailHeading = ref<HTMLElement>()

/**
 * Visit削除後のFind失敗だけをPage既存のRefreshへ接続する。
 * Componentからの依頼は全Pending / Overlay / DOM同期後。候補Placeの復旧とは混同しない。
 */
function focusPlanRecovery(): void {

  if (!import.meta.client
      || isTravelPlanDetailPending.value
      || !planQuery.isError.value) {
    return
  }
  const heading = detailHeading.value
  if (!heading?.isConnected || heading.closest('[inert]')) {
    return
  }
  heading.querySelector<HTMLButtonElement>('.refresh-button:not(:disabled)')
      ?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="page detail-page">
    <!-- Loading 中の操作は native modal の全画面 Overlay で止める。 -->
    <nav class="detail-page__navigation" aria-label="旅行プラン詳細から移動">
      <RouterLink class="ui-nav-link" :to="{ name: RouteName.Home }">次の旅へ戻る</RouterLink>
      <RouterLink class="ui-nav-link" :to="{ name: RouteName.TravelPlanList }">旅行プラン一覧へ</RouterLink>
      <RouterLink class="ui-nav-link" :to="{ name: RouteName.PlaceList }">場所の一覧を見る</RouterLink>
    </nav>

    <LoadingOverlay
        v-slot="{ interactionReleased, ownsReleasedModalFocus }"
        class="detail-page__content"
        :active="isTravelPlanDetailPending"
        full-screen
        :label="loadingLabel"
    >
      <section class="workspace" aria-labelledby="detail-page-title">
        <header ref="detailHeading" class="detail-page__heading">
          <div>
            <p class="kicker">YOUR JOURNEY</p>
            <h1 id="detail-page-title">旅行プラン詳細</h1>
          </div>
          <div class="detail-page__actions">
            <!-- 再取得中も導線と幅を保つ。操作は全画面 modal の inert semantics で停止する。 -->
            <RouterLink
                v-if="plan
                  && (planQuery.isSuccess.value || planQuery.isPending.value)
                "
                class="ui-nav-link"
                :aria-disabled="isTravelPlanDetailPending"
                :tabindex="isTravelPlanDetailPending ? -1 : undefined"
                :to="{ name: RouteName.TravelPlanEdit, params: { id: plan.id } }"
            >
              編集する
            </RouterLink>
            <RouterLink
                v-if="plan && (planQuery.isSuccess.value || planQuery.isPending.value)"
                class="ui-nav-link"
                :aria-disabled="isTravelPlanDetailPending"
                :tabindex="isTravelPlanDetailPending ? -1 : undefined"
                :to="{ name: RouteName.TravelPlanBudget, params: { id: plan.id } }"
            >
              見積・予算を管理
            </RouterLink>
            <RefreshButton
                label="旅行プランを更新"
                :disabled="isTravelPlanDetailPending"
                :busy="planQuery.isPending.value"
                @click="refreshPlan"
            />
          </div>
        </header>

        <div v-if="planQuery.isError.value"
             class="message message--error"
             role="alert">
          <span>旅行プランの読み込みに失敗しました。表示を復旧するには右上の更新ボタンから再試行してください。</span>
        </div>

        <TravelPlanDetails :overview="overview"/>

        <TravelPlanVisits
            :visits="plan?.visits"
            :available-places="availablePlacesToAdd"
            :has-place-error="placeQuery.isError.value"
            :has-plan-error="planQuery.isError.value"
            :is-pending="isTravelPlanDetailPending"
            :interaction-released="interactionReleased"
            :owns-released-modal-focus="ownsReleasedModalFocus"
            :can-add-visits="canAddVisits"
            :can-retry-places="canRetryPlaces"
            :can-add-visit="canAddVisit"
            :can-remove-visit="canRemoveVisit"
            :add-visit="addVisit"
            :remove-visit="removeVisit"
            :retry-places="retryPlaces"
            @request-plan-recovery-focus="focusPlanRecovery"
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

.detail-page__navigation {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 24px;
}

.detail-page__heading {
  align-items: flex-start;
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  justify-content: space-between;
  margin-bottom: 24px;
}

.detail-page__heading > div:first-child {
  flex: 1 1 240px;
  min-width: 0;
}

.detail-page__heading .kicker {
  margin-bottom: 8px;
}

.detail-page__heading h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.9rem, 4vw, 2.8rem);
  font-weight: 500;
  margin: 0;
  overflow-wrap: anywhere;
}

.detail-page__actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
  margin-left: auto;
  max-width: 100%;
}

.detail-page__actions .ui-nav-link {
  max-width: 100%;
  overflow-wrap: anywhere;
}

/* Overlay は操作範囲だけを所有し、面と余白は内側の workspace に一度だけ与える。 */
.workspace { padding: clamp(24px, 5vw, 48px); }

@media (max-width: 560px) {
  .workspace { padding: 18px; }
}

</style>
