<script setup lang="ts">
import { definePageMeta, useHead, useRoute } from '#imports'
import { nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import type { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanBudgetPageModel } from '~/ui/pages/travel-plans/[id]/useTravelPlanBudgetPageModel'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RefreshButton from '~/ui/parts/RefreshButton.vue'
import { RouteName } from '~/ui/support/navigation/RouteName'

/**
 * Plan を切り替えると別 Page instance / Query / Form を構築する。
 * Route name と Query key は、それぞれ navigation と取得 lifecycle の別契約。
 */
definePageMeta({
    name:     'travel-plan-budget',
    key:      route => `travel-plan:budget:${String(route.params.id)}`,
    validate: route => TravelPlanId.isValid(route.params.id),
})

useHead({ title: '見積・予算を管理 — Michi' })

const planId = TravelPlanId.parse(useRoute().params.id as string)
const {
  budgetOverviewQuery,
  estimateRemoveCommand,
  overview,
  estimateItems,
  visits,
  estimateForm,
  editingEstimateId,
  editingEstimateMissing,
  hasHistoricalSelection,
  hasEstimateInput,
  removeTargetId,
  limitForm,
  isBudgetPending,
  budgetLoadingLabel,
  canRefresh,
  canEdit,
  canSaveEstimate,
  canCancelEstimate,
  canSaveLimit,
  canStartEdit,
  canRemove,
  refreshOverview,
  startEdit,
  cancelEstimate,
  saveEstimate,
  requestRemove,
  cancelRemove,
  removeEstimate,
  saveLimit,
} = useTravelPlanBudgetPageModel(planId)

const nameInput = ref<HTMLInputElement>()
const estimateListHeading = ref<HTMLElement>()
const queryFailure = ref<HTMLElement>()
const removalFocus = ref<'list' | 'confirmation'>()
let removeTrigger: HTMLElement | undefined
let removeConfirmation: HTMLElement | undefined
const yenFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' })

// 成功で消える行と、失敗で残る確認操作の focus 先を区別する。
// Command completion 自体は抑止せず、Model が開始する必須 refresh / modal の解除を待つ。
estimateRemoveCommand.watch({
    onSuccess() {
      if (import.meta.client) {
        removalFocus.value = 'list'
      }
    },
    onFailure() {
      if (import.meta.client) {
        removalFocus.value = 'confirmation'
      }
    },
})

watch(
    [isBudgetPending, removalFocus],
    async ([busy, target]) => {
      if (!import.meta.client || busy || target === undefined) {
        return
      }
      // Child LoadingOverlay の post-flush dialog.close() と、inert / disabled の DOM 更新後に移動する。
      await nextTick()
      if (isBudgetPending.value || removalFocus.value !== target) {
        return
      }

      removalFocus.value = undefined
      const destination = target === 'list'
          ? estimateListHeading.value ?? queryFailure.value
          : removeConfirmation
      if (destination?.isConnected) {
        destination.focus()
      }
    },
    { flush: 'post' }
)

function formatYen(amount: number): string {
  return yenFormatter.format(amount)
}

async function editEstimate(id: CostEstimateId): Promise<void> {
  if (!canStartEdit(id)) {
    return
  }
  startEdit(id)
  await nextTick()
  nameInput.value?.focus()
}

function requestRemoval(id: CostEstimateId, event: Event): void {
  if (!canRemove(id)) {
    return
  }
  removeTrigger = event.currentTarget as HTMLElement
  requestRemove(id)
}

async function cancelRemoval(): Promise<void> {
  if (isBudgetPending.value) {
    return
  }
  cancelRemove()
  await nextTick()
  if (!isBudgetPending.value && removeTrigger?.isConnected) {
    removeTrigger.focus()
  }
}

async function confirmRemoval(id: CostEstimateId, event: Event): Promise<void> {
  if (!canRemove(id) || removeTargetId.value !== id) {
    return
  }
  removeConfirmation = event.currentTarget as HTMLElement
  await removeEstimate(id)
}
</script>

<template>
  <div class="page budget-page">
    <LoadingOverlay
        class="budget-page__content"
        :active="isBudgetPending"
        full-screen
        :label="budgetLoadingLabel"
    >
      <section aria-labelledby="budget-page-title">
        <header class="budget-page__heading">
          <div class="budget-page__title">
            <p class="kicker">PLAN YOUR BUDGET</p>
            <h1 id="budget-page-title">見積・予算を管理</h1>
            <p v-if="overview" class="budget-page__plan-name">{{ overview.plan.title }}</p>
          </div>
          <div class="budget-page__heading-actions">
            <RouterLink
                class="ui-nav-link"
                :to="{ name: RouteName.TravelPlanDetail, params: { id: planId } }"
            >プラン詳細</RouterLink>
            <RefreshButton
                label="見積・予算を更新"
                :disabled="!canRefresh"
                :busy="budgetOverviewQuery.isPending.value"
                @click="refreshOverview"
            />
          </div>
        </header>

        <div v-if="budgetOverviewQuery.isError.value"
             ref="queryFailure"
             class="message message--error"
             role="alert"
             tabindex="-1"
        >
          見積・予算の読み込みに失敗しました。入力は保持しています。右上の更新ボタンから再試行してください。
        </div>

        <template v-if="overview">
          <dl class="budget-page__summary">
            <div>
              <dt>見積合計</dt>
              <dd>{{ formatYen(overview.estimatedTotal.amount) }}</dd>
            </div>
            <div>
              <dt>予算上限</dt>
              <dd>{{ overview.setting.limit === undefined ? '未設定' : formatYen(overview.setting.limit.amount) }}</dd>
            </div>
            <div :class="{ 'budget-page__over-budget': overview.isOverBudget }">
              <dt>{{ overview.isOverBudget ? '上限超過額' : '残額' }}</dt>
              <dd>
                {{ overview.remaining === undefined ? '—' : formatYen(Math.abs(overview.remaining.amount)) }}
                <span v-if="overview.isOverBudget" class="budget-page__summary-help">上限を超えています。見積は引き続き登録できます。</span>
                <span v-else-if="overview.remaining === undefined" class="budget-page__summary-help">上限を設定すると表示します。</span>
              </dd>
            </div>
          </dl>

          <section class="budget-page__section" aria-labelledby="budget-limit-heading">
            <h2 id="budget-limit-heading">予算上限（任意）</h2>
            <p id="budget-limit-help" class="budget-page__help">円の整数で入力してください。空欄で保存すると上限を解除します。</p>
            <form v-if="limitForm"
                  class="budget-page__limit-form"
                  @submit.prevent="saveLimit">
              <label class="budget-page__field" for="budget-limit">
                上限額（円）
                <input id="budget-limit"
                       v-model="limitForm.amount"
                       type="text"
                       inputmode="numeric"
                       pattern="[0-9]*"
                       aria-describedby="budget-limit-help"
                       :disabled="!canEdit"
                >
              </label>
              <Button
                  type="submit"
                  :disabled="!canSaveLimit"
                  :variant="ButtonVariant.Secondary">
                {{ limitForm.amount.trim() === '' ? '上限を解除' : '上限を保存' }}
              </Button>
            </form>
          </section>
        </template>

        <!-- Form は取得失敗時も mount を保つ。再試行後も未保存入力を保持する。 -->
        <section class="budget-page__section" aria-labelledby="estimate-form-heading">
          <h2 id="estimate-form-heading">{{ editingEstimateId === undefined ? '見積を追加' : '見積を編集' }}</h2>
          <p id="estimate-form-help" class="budget-page__help">
            実際の支出ではなく予定する費用です。旅行全体、または特定の訪問予定に関連付けられます。
          </p>
          <p v-if="editingEstimateMissing"
             class="message message--error"
             role="alert">
            編集中の見積は最新の一覧にありません。入力を取り消して一覧を確認してください。
          </p>
          <form class="budget-page__estimate-form"
                aria-describedby="estimate-form-help"
                @submit.prevent="saveEstimate">
            <label class="budget-page__field budget-page__field--wide" for="estimate-name">
              見積名（必須）
              <input id="estimate-name"
                     ref="nameInput"
                     v-model="estimateForm.name"
                     type="text"
                     maxlength="120"
                     required
                     placeholder="例：往復の交通費"
                     :disabled="!canEdit"
              >
            </label>
            <label class="budget-page__field" for="estimate-amount">
              金額（円・必須）
              <input id="estimate-amount"
                     v-model="estimateForm.amount"
                     type="text"
                     inputmode="numeric"
                     pattern="[0-9]+"
                     required
                     aria-describedby="estimate-amount-help"
                     :disabled="!canEdit"
              >
              <span id="estimate-amount-help" class="budget-page__help">0以上の整数で入力</span>
            </label>
            <label class="budget-page__field" for="estimate-visit">
              関連する訪問予定
              <select
                  id="estimate-visit"
                  v-model="estimateForm.visitId"
                  :disabled="!canEdit">
                <option value="">旅行全体</option>
                <option
                    v-if="hasHistoricalSelection"
                    :value="estimateForm.originalVisitId">
                  現在の関連を保持（訪問予定は削除済み）
                </option>
                <option
                    v-for="visit in visits"
                    :key="visit.id"
                    :value="visit.id">
                  {{ visit.place.name }}への訪問予定
                </option>
              </select>
            </label>
            <div class="budget-page__form-actions budget-page__field--wide">
              <Button type="submit" :disabled="!canSaveEstimate">
                {{ editingEstimateId === undefined ? '見積を追加' : '変更を保存' }}
              </Button>
              <Button v-if="hasEstimateInput"
                      :disabled="!canCancelEstimate"
                      :variant="ButtonVariant.Secondary"
                      @click="cancelEstimate"
              >
                入力を取り消す
              </Button>
            </div>
          </form>
        </section>

        <section
            v-if="overview"
            class="budget-page__section"
            aria-labelledby="estimate-list-heading">
          <h2 id="estimate-list-heading"
              ref="estimateListHeading"
              tabindex="-1">見積一覧 <span class="budget-page__count">{{ estimateItems.length }}件</span></h2>
          <p v-if="estimateItems.length === 0" class="budget-page__empty">見積はまだありません。交通費や宿泊費など、予定する費用を追加しましょう。</p>
          <p v-if="hasEstimateInput" class="budget-page__help">別の見積を編集するには、現在の入力を保存するか取り消してください。</p>
          <ul v-if="estimateItems.length > 0"
              class="budget-page__estimates"
              aria-label="登録した見積">
            <li v-for="item in estimateItems"
                :key="item.id"
                class="budget-page__estimate">
              <div class="budget-page__estimate-description">
                <h3>{{ item.name }}</h3>
                <p>{{ item.association }}</p>
              </div>
              <strong class="budget-page__amount">{{ formatYen(item.amount) }}</strong>
              <div class="budget-page__item-actions">
                <Button
                    :disabled="!canStartEdit(item.id)"
                    :variant="ButtonVariant.Secondary"
                    @click="editEstimate(item.id)">
                  <span class="budget-page__sr-only">{{ item.name }}を</span>編集
                </Button>
                <Button
                    :disabled="!canRemove(item.id)"
                    :variant="ButtonVariant.Secondary"
                    @click="requestRemoval(item.id, $event)">
                  <span class="budget-page__sr-only">{{ item.name }}を</span>削除
                </Button>
              </div>
              <div v-if="removeTargetId === item.id"
                   class="budget-page__remove-confirm"
                   role="group"
                   :aria-label="`${item.name}の削除確認`">
                <p>「{{ item.name }}」の見積を削除しますか？</p>
                <Button
                    :disabled="!canRemove(item.id)"
                    :variant="ButtonVariant.Secondary"
                    @click="confirmRemoval(item.id, $event)">削除する</Button>
                <Button
                    :disabled="isBudgetPending"
                    :variant="ButtonVariant.Secondary"
                    @click="cancelRemoval">取り消す</Button>
              </div>
            </li>
          </ul>
        </section>
      </section>
    </LoadingOverlay>
  </div>
</template>

<style scoped>
.budget-page {
  max-width: 1000px;
  padding: 32px 0 80px;
}

.budget-page__content {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: clamp(24px, 5vw, 48px);
}

.budget-page__heading {
  align-items: flex-start;
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  justify-content: space-between;
  margin-bottom: 24px;
}

.budget-page__title {
  flex: 1 1 240px;
  min-width: 0;
}

.budget-page__heading-actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
  margin-left: auto;
  max-width: 100%;
}

.budget-page__heading .kicker { margin-bottom: 8px; }

.budget-page h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  font-weight: 500;
  line-height: 1.3;
  margin: 0;
  overflow-wrap: anywhere;
}

.budget-page__plan-name {
  color: var(--ink-soft);
  line-height: 1.8;
  margin: 16px 0 0;
  overflow-wrap: anywhere;
}

.budget-page__summary {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
}

.budget-page__summary > div {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 12px;
  min-width: 0;
  padding: 20px;
}

.budget-page__summary dt,
.budget-page__help {
  color: var(--ink-soft);
  font-size: 0.82rem;
  line-height: 1.8;
}

.budget-page__summary dd {
  font-size: clamp(1.3rem, 2.7vw, 1.8rem);
  font-weight: 600;
  margin: 10px 0 0;
  overflow-wrap: anywhere;
}

.budget-page__summary-help {
  display: block;
  font-size: 0.78rem;
  font-weight: 400;
  line-height: 1.7;
  margin: 12px 0 0;
}

.budget-page__summary .budget-page__over-budget {
  border-color: #a0442e;
  color: #853722;
}

.budget-page__section {
  border-top: 1px solid var(--line);
  margin-top: 32px;
  padding-top: 28px;
}

.budget-page h2 {
  font-size: 1.15rem;
  margin: 0 0 12px;
}

.budget-page__limit-form,
.budget-page__form-actions,
.budget-page__item-actions,
.budget-page__remove-confirm {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.budget-page__limit-form { align-items: flex-end; }

.budget-page__estimate-form {
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.budget-page__field {
  display: flex;
  flex-direction: column;
  font-size: 0.85rem;
  gap: 8px;
  min-width: 0;
}

.budget-page__field--wide { grid-column: 1 / -1; }

.budget-page input,
.budget-page select {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--ink);
  font: inherit;
  min-height: 46px;
  min-width: 0;
  padding: 12px;
  width: 100%;
}

.budget-page input:focus-visible,
.budget-page select:focus-visible {
  outline: 3px solid var(--moss);
  outline-offset: 3px;
}

.budget-page input:disabled,
.budget-page select:disabled { opacity: 0.6; }

.budget-page__count { color: var(--ink-soft); font-size: 0.8rem; }
.budget-page__empty { color: var(--ink-soft); line-height: 1.9; }
.budget-page__estimates { list-style: none; margin: 20px 0 0; padding: 0; }

.budget-page__estimate {
  align-items: center;
  border-bottom: 1px solid var(--line);
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr) auto;
  padding: 20px 0;
}

.budget-page__estimate h3 {
  font-size: 1rem;
  margin: 0 0 8px;
  overflow-wrap: anywhere;
}

.budget-page__estimate-description p {
  color: var(--ink-soft);
  font-size: 0.8rem;
  line-height: 1.8;
  margin: 0;
  overflow-wrap: anywhere;
}

.budget-page__amount { overflow-wrap: anywhere; }
.budget-page__item-actions { grid-column: 1 / -1; justify-content: flex-end; }

.budget-page__remove-confirm {
  background: var(--cream);
  border: 1px solid #a0442e;
  border-radius: 8px;
  grid-column: 1 / -1;
  padding: 16px;
}

.budget-page__remove-confirm p { flex-basis: 100%; margin: 0; overflow-wrap: anywhere; }

.budget-page__sr-only {
  clip-path: inset(50%);
  height: 1px;
  overflow: hidden;
  position: absolute;
  white-space: nowrap;
  width: 1px;
}

@media (max-width: 640px) {
  .budget-page__summary { grid-template-columns: 1fr; }
  .budget-page__summary > div { padding: 16px; }
  .budget-page__estimate-form { grid-template-columns: 1fr; }
  .budget-page__estimate { grid-template-columns: 1fr; }
  .budget-page__item-actions { justify-content: flex-start; }
}

@media (max-width: 560px) {
  .budget-page__content { padding: 18px; }
}
</style>
