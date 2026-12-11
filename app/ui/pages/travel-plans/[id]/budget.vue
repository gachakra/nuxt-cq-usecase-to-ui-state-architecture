<script setup lang="ts">
import { definePageMeta, useHead, useRoute } from '#imports'
import { nextTick, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'

import type { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import BudgetEstimateForm from '~/ui/components/BudgetEstimateForm.vue'
import { useTravelPlanBudgetPageModel } from '~/ui/pages/travel-plans/[id]/useTravelPlanBudgetPageModel'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RefreshButton from '~/ui/parts/RefreshButton.vue'
import { CurrencyFormatter } from '~/ui/support/currency/formatters/CurrencyFormatter'
import { RouteName } from '~/ui/support/navigation/RouteName'


/* ===== Meta ===== */

/**
 * Plan を切り替えると別 Page instance / Query / Form を構築する。
 * Route name と Query key は、それぞれ navigation と取得 lifecycle の別契約。
 */
definePageMeta({
  name:     'travel-plan-budget',
  key:      route => `travel-plan:budget:${String(route.params.id)}`,
  validate: route => TravelPlanId.isValid(route.params.id),
})

useHead({ title: '見積・予算を管理' })


/* ===== Page Model ===== */

const planId = TravelPlanId.parse(useRoute().params.id as string)
const {
  budgetOverviewQuery,
  estimateUpdateCommand,
  estimateRemoveCommand,
  overview,
  estimateItems,
  visits,
  estimateForm,
  editingEstimateId,
  editingEstimateOutsideList,
  editingEstimateMissing,
  hasHistoricalSelection,
  hasEstimateInput,
  removeTargetId,
  limitForm,
  isBudgetPending,
  isBudgetChangePending,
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


/* ===== Editing Focus ===== */

interface EditFocusIntent {

  readonly id: CostEstimateId

  readonly origin: HTMLElement
}

const loadingOverlay = ref<InstanceType<typeof LoadingOverlay>>()
const estimateList = ref<HTMLElement>()
const estimateListHeading = ref<HTMLElement>()
const queryFailure = ref<HTMLElement>()

// 起点と、編集が終わった後に戻す行だけを一時的に記録する。
let submittedEdit: EditFocusIntent | undefined
const editReturnFocus = shallowRef<EditFocusIntent>()

estimateUpdateCommand.watch({
  onSuccess(estimate) {
    const submitted = submittedEdit
    submittedEdit = undefined
    if (submitted?.id === estimate.id) {
      editReturnFocus.value = submitted
    }
  },
  onFailure() {
    submittedEdit = undefined
  },
})

watch(
    [isBudgetPending, () => loadingOverlay.value?.interactionReleased, editReturnFocus],
    async ([busy, released, intent]) => {
      if (busy || !released || !intent) {
        return
      }

      await nextTick()
      const overlay = loadingOverlay.value
      if (editReturnFocus.value !== intent || isBudgetPending.value || !overlay?.interactionReleased) {
        return
      }

      editReturnFocus.value = undefined
      const active = document.activeElement
      if (!intent.origin.contains(active)
          && active !== document.body
          && !overlay.ownsReleasedModalFocus()) {
        return
      }

      // 更新後の一覧を優先し、対象行が無い場合は一覧か再取得の案内へ送る。
      const edit = estimateList.value?.querySelector<HTMLButtonElement>(
          `button[data-estimate-edit-id="${intent.id}"]:not([disabled])`,
      )
      const destination = edit ?? estimateListHeading.value ?? queryFailure.value
      if (destination?.isConnected && !destination.closest('[inert]')) {
        destination.focus()
      }
    },
    { flush: 'post' },
)


/* ===== Removal Focus ===== */

const removalFocus = ref<'list' | 'confirmation'>()
let removeTrigger: HTMLElement | undefined
let removeConfirmation: HTMLElement | undefined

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

/* ===== Actions ===== */

async function editEstimate(id: CostEstimateId): Promise<void> {

  if (!canStartEdit(id)) {
    return
  }

  startEdit(id)
  await nextTick()
  if (editingEstimateId.value === id && !isBudgetPending.value) {
    estimateList.value?.querySelector<HTMLInputElement>('#estimate-name')?.focus()
  }
}

async function submitEstimate(event: SubmitEvent, id: CostEstimateId | undefined): Promise<void> {

  if (!canSaveEstimate.value || id !== editingEstimateId.value) {
    return
  }

  const origin = event.target
  if (import.meta.client && id !== undefined && origin instanceof HTMLFormElement) {
    submittedEdit = { id, origin }
  }
  await saveEstimate()
}

function cancelEditingEstimate(event: MouseEvent, id: CostEstimateId | undefined): void {

  if (id === undefined || !canCancelEstimate.value || id !== editingEstimateId.value) {
    return
  }

  const origin = event.currentTarget
  cancelEstimate()
  if (import.meta.client && origin instanceof HTMLElement) {
    editReturnFocus.value = { id, origin }
  }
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
        ref="loadingOverlay"
        class="budget-page__content"
        :active="isBudgetPending"
        :coverage="isBudgetChangePending ? 'full-screen' : 'below-header'"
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
          {{ budgetOverviewQuery.uiErrorMessage.value ?? '見積・予算の読み込みに失敗しました。' }}入力は保持しています。右上の更新ボタンから再試行してください。
        </div>

        <template v-if="overview">
          <dl class="budget-page__summary">
            <div>
              <dt>見積合計</dt>
              <dd>{{ CurrencyFormatter.format(overview.estimatedTotal.amount) }}</dd>
            </div>
            <div>
              <dt>予算上限</dt>
              <dd>{{ overview.setting.limit === undefined ? '未設定' : CurrencyFormatter.format(overview.setting.limit.amount) }}</dd>
            </div>
            <div :class="{ 'budget-page__over-budget': overview.isOverBudget }">
              <dt>{{ overview.isOverBudget ? '上限超過額' : '残額' }}</dt>
              <dd>
                {{ overview.remaining === undefined ? '—' : CurrencyFormatter.format(Math.abs(overview.remaining.amount)) }}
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

        <section class="budget-page__section" aria-labelledby="estimate-form-heading">
          <h2 id="estimate-form-heading">見積を追加</h2>
          <p v-if="editingEstimateId !== undefined" class="budget-page__help">
            編集中の見積を保存するか取り消すと、新しい見積を追加できます。
          </p>
          <template v-else>
            <p id="estimate-form-help" class="budget-page__help">
              実際の支出ではなく予定する費用です。旅行全体、または特定の訪問予定に関連付けられます。
            </p>
            <BudgetEstimateForm
                v-model="estimateForm"
                heading-id="estimate-form-heading"
                description-id="estimate-form-help"
                :visits="visits"
                :has-visit-snapshot="overview !== undefined"
                :has-historical-selection="hasHistoricalSelection"
                :can-edit="canEdit"
                :can-save="canSaveEstimate"
                :has-input="hasEstimateInput"
                :can-cancel="canCancelEstimate"
                @submit="submitEstimate($event, undefined)"
                @cancel="cancelEstimate"
            />
          </template>
        </section>

        <section
            v-if="overview || editingEstimateId !== undefined"
            ref="estimateList"
            class="budget-page__section"
            aria-labelledby="estimate-list-heading">
          <h2 id="estimate-list-heading"
              ref="estimateListHeading"
              tabindex="-1">見積一覧 <span v-if="overview" class="budget-page__count">{{ estimateItems.length }}件</span></h2>
          <p v-if="overview && estimateItems.length === 0" class="budget-page__empty">見積はまだありません。交通費や宿泊費など、予定する費用を追加しましょう。</p>
          <p v-if="editingEstimateId === undefined && hasEstimateInput && overview"
             class="budget-page__help">別の見積を編集するには、現在の入力を保存するか取り消してください。</p>
          <div v-if="editingEstimateOutsideList"
               class="budget-page__edit-recovery">
            <h3 id="estimate-edit-heading">見積を編集</h3>
            <p v-if="editingEstimateMissing" id="estimate-edit-help" class="message message--error" role="alert">
              編集中の見積は最新の一覧にありません。入力を取り消して一覧を確認してください。
            </p>
            <p v-else id="estimate-edit-help" class="budget-page__help">
              見積の一覧を確認できません。再取得するか、編集を取り消してください。
            </p>
            <BudgetEstimateForm
                v-model="estimateForm"
                heading-id="estimate-edit-heading"
                description-id="estimate-edit-help"
                editing
                :visits="visits"
                :has-visit-snapshot="overview !== undefined"
                :has-historical-selection="hasHistoricalSelection"
                :can-edit="false"
                :can-save="false"
                :has-input="true"
                :can-cancel="canCancelEstimate"
                @submit="submitEstimate($event, editingEstimateId)"
                @cancel="cancelEditingEstimate($event, editingEstimateId)"
            />
          </div>
          <ul v-if="estimateItems.length > 0"
              class="budget-page__estimates"
              aria-label="登録した見積">
            <li v-for="item in estimateItems"
                :key="item.id"
                class="budget-page__estimate">
              <div v-if="editingEstimateId === item.id" class="budget-page__inline-edit">
                <h3 id="estimate-edit-heading">見積を編集</h3>
                <BudgetEstimateForm
                    v-model="estimateForm"
                    heading-id="estimate-edit-heading"
                    editing
                    :visits="visits"
                    :has-visit-snapshot="true"
                    :has-historical-selection="hasHistoricalSelection"
                    :can-edit="canEdit"
                    :can-save="canSaveEstimate"
                    :has-input="true"
                    :can-cancel="canCancelEstimate"
                    @submit="submitEstimate($event, item.id)"
                    @cancel="cancelEditingEstimate($event, item.id)"
                />
              </div>
              <template v-else>
                <div class="budget-page__estimate-description">
                  <h3>{{ item.name }}</h3>
                  <p>{{ item.association }}</p>
                </div>
                <strong class="budget-page__amount">{{ CurrencyFormatter.format(item.amount) }}</strong>
                <div class="budget-page__item-actions">
                  <Button
                      :disabled="!canStartEdit(item.id)"
                      :variant="ButtonVariant.Secondary"
                      :data-estimate-edit-id="item.id"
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
              </template>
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
.budget-page :deep(.budget-page__help) {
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
.budget-page :deep(.budget-page__form-actions),
.budget-page__item-actions,
.budget-page__remove-confirm {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.budget-page__limit-form { align-items: flex-end; }

.budget-page :deep(.budget-page__estimate-form) {
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.budget-page :deep(.budget-page__field) {
  display: flex;
  flex-direction: column;
  font-size: 0.85rem;
  gap: 8px;
  min-width: 0;
}

.budget-page :deep(.budget-page__field--wide) { grid-column: 1 / -1; }

.budget-page :deep(input),
.budget-page :deep(select) {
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

.budget-page :deep(input:focus-visible),
.budget-page :deep(select:focus-visible) {
  outline: 3px solid var(--moss);
  outline-offset: 3px;
}

.budget-page :deep(input:disabled),
.budget-page :deep(select:disabled) { opacity: 0.6; }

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

.budget-page__inline-edit,
.budget-page__edit-recovery {
  border: 1px solid var(--line);
  border-radius: 8px;
  grid-column: 1 / -1;
  min-width: 0;
  padding: clamp(12px, 3vw, 20px);
}

.budget-page__edit-recovery h3 {
  font-size: 1rem;
  margin: 0 0 8px;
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
  .budget-page :deep(.budget-page__estimate-form) { grid-template-columns: 1fr; }
  .budget-page__estimate { grid-template-columns: 1fr; }
  .budget-page__item-actions { justify-content: flex-start; }
}

@media (max-width: 560px) {
  .budget-page__content { padding: 18px; }
}
</style>
