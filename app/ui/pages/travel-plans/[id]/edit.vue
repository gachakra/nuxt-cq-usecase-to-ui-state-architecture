<script setup lang="ts">
import { definePageMeta, navigateTo, useHead, useRoute } from '#imports'
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanUpdateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanUpdateUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { useLoadingLabel } from '~/ui/support/feedback/useLoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'
import { useKeyboardRetryFocus } from '~/ui/support/interaction/useKeyboardRetryFocus'
import { RouteName } from '~/ui/support/navigation/RouteName'
import DestinationRegionPicker from '~/ui/widgets/DestinationRegionPicker/DestinationRegionPicker.vue'
import { RegionPickerLayout } from '~/ui/widgets/DestinationRegionPicker/RegionPickerLayout'
import TravelPlanVisitInput from '~/ui/components/TravelPlanVisitInput.vue'


/* ===== Meta ===== */

definePageMeta({
  name:     'travel-plan-edit',
  key:      route => `travel-plan:edit:${String(route.params.id)}`,
  validate: route => TravelPlanId.isValid(route.params.id),
})

useHead({ title: '旅行プランを編集' })


/* ===== Inputs ===== */

const planId = TravelPlanId.parse(useRoute().params.id as string)


/* ===== Dependencies ===== */

const findUseCase = useTravelPlanFindUseCase()
const updateUseCase = useTravelPlanUpdateUseCase()
const placeListUseCase = usePlaceListUseCase()

const toast = Toast.use()


/* ===== Command / Query Executions ===== */

const planFindQuery = createQueryExecution(
    `travel-plan:edit:${planId}`,
    findUseCase,
    () => planId,
    { initial: 'server' },
)
const placeListQuery = createQueryExecution(
    `travel-plan:edit:places:${planId}`,
    placeListUseCase,
    () => undefined,
    { initial: 'server' },
)

const planUpdateCommand = createCommandExecution(updateUseCase)


/* ===== View Model / Derived State ===== */

// ページ内だけの未保存入力。取得前から blank Form を表示し、SSR / hydration を含む
// 取得 data の反映は Query watcher が行う。Form の存在は取得成功や保存可否を意味しない。
const planForInitialization = planFindQuery.data.value
const form = ref(TravelPlanContentForm.fromPlan(planForInitialization))
let formInitialized = planForInitialization !== undefined

// 保存後の Navigation は Page が所有し、完了までは Header を含めて操作を止める。
const isNavigatingAfterSave = ref(false)
const isFetching = computed(() => planFindQuery.isPending.value)
const isSaving = computed(() => planUpdateCommand.isPending.value || isNavigatingAfterSave.value)
const isBusy = computed(() => isFetching.value || isSaving.value)

const loadingLabel = useLoadingLabel({
  TravelPlanSave:  [isSaving],
  TravelPlanFetch: [planFindQuery.isPending],
  PlaceFetch:      [placeListQuery.isPending],
})

// 取得 Query が成功し、編集元のプランを利用できる間だけ編集・保存を許す、この画面の UX policy。
// retained Form / data があっても refresh pending / failure では操作を止める。
// 取得したプランの freshness や server-side lost update の防止は保証しない。
const formDataReady = computed(() => (
    planFindQuery.isSuccess.value && planFindQuery.hasData.value
))
const hasPlan = computed(() => planFindQuery.hasData.value)
const canEdit = computed(() => (
    formDataReady.value
    && !isSaving.value
    && !planUpdateCommand.isSuccess.value
))
const canEditVisits = computed(() => canEdit.value && placeListQuery.isSuccess.value)

// 初回取得失敗の復旧に限定し、編集中の Form を手動再取得で置き換えない。
const canRetryPlan = computed(() => (
    planFindQuery.isError.value
    && !isSaving.value
    && !planUpdateCommand.isSuccess.value
))

// Plan の取得失敗中でも Place 単独の再試行を許す。保存・遷移中は再取得しない。
const canRetryPlaces = computed(() => (
    placeListQuery.isError.value
    && !isSaving.value
    && !planUpdateCommand.isSuccess.value
))

const canSave = computed(() => (
    canEditVisits.value
    && TravelPlanContentForm.isValid(form.value)
    && form.value.visits.every(visit => placeListQuery.data.value?.some(place => place.id === visit.placeId))
))


/* ===== Highlight Removal Focus ===== */

const highlightFields = ref<HTMLElement>()
let highlightFocusIntent: { readonly trigger: HTMLElement } | undefined


/* ===== Local Retry Focus ===== */

const loadingOverlay = ref<InstanceType<typeof LoadingOverlay>>()
const visitInput = ref<InstanceType<typeof TravelPlanVisitInput>>()
const placesFailure = ref<HTMLElement>()
const planFailure = ref<HTMLElement>()
const titleInput = ref<HTMLInputElement>()
const retryWithFocus = useKeyboardRetryFocus(() => loadingOverlay.value)


/* ===== Synchronization / Reactions ===== */

placeListQuery.watch({
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})

planFindQuery.watch({
  onDataUpdated(data) {
    // 取得・初回失敗からの復旧で一度だけ初期化し、以降は未保存の入力を Form が所有する。
    if (!formInitialized) {
      form.value = TravelPlanContentForm.fromPlan(data)
      formInitialized = true
    }
  },
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})

planUpdateCommand.watch({
  async onSuccess() {
    toast.success('保存しました。')

    if (import.meta.server) {
      return
    }

    isNavigatingAfterSave.value = true
    try {
      await navigateTo({ name: RouteName.TravelPlanDetail, params: { id: planId } })
    }
    finally {
      isNavigatingAfterSave.value = false
    }
  },
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})


/* ===== Actions ===== */

async function savePlan(): Promise<void> {
  if (!canSave.value) {
    return
  }
  await planUpdateCommand.execute(
      planId,
      TravelPlanContentForm.toUpdateInput(form.value),
  )
}

async function retryPlan(event: MouseEvent): Promise<void> {

  if (!canRetryPlan.value) {
    return
  }

  await retryWithFocus(event, () => planFindQuery.refresh(), () => {
    if (canRetryPlan.value) {
      planFailure.value?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
    }
    else if (canEdit.value) {
      titleInput.value?.focus()
    }
  })
}

async function retryPlaces(event: MouseEvent): Promise<void> {

  if (!canRetryPlaces.value) {
    return
  }

  await retryWithFocus(event, () => placeListQuery.refresh(), () => {
    if (canRetryPlaces.value) {
      placesFailure.value?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
    }
    else if (canEditVisits.value) {
      visitInput.value?.focusForAdding()
    }
    else if (canRetryPlan.value) {
      // PlanとPlaceは独立して復旧する。Planが失敗中ならまだ訪問を編集できない。
      planFailure.value?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
    }
  })
}

function orderDates(): void {
  // 通常の v-model は input で同期され、その後の change で最新の Form を調整する。
  form.value = TravelPlanContentForm.orderDates(form.value)
}


/**
 * index-keyで再利用されるDOMより、削除後の行順を根拠に次の操作先を選ぶ。
 * Form値を移し替えず、Keyboard相当でFocusの起点がある操作だけを対象とする。
 */
async function removeHighlight(index: number, event: MouseEvent): Promise<void> {

  if (!canEdit.value
      || index < 0
      || index >= form.value.highlights.length) {
    return
  }

  const trigger = event.currentTarget
  highlightFocusIntent = undefined
  const keyboard = import.meta.client
      && isKeyboardClick(event)
      && trigger instanceof HTMLElement
      && document.activeElement === trigger
  form.value.highlights.splice(index, 1)
  if (!keyboard) {
    return
  }

  const intent = { trigger }
  highlightFocusIntent = intent
  await nextTick()
  if (highlightFocusIntent !== intent) {
    return
  }
  highlightFocusIntent = undefined

  const fields = highlightFields.value
  // 新しい保存・Overlay・離脱・別のFocus操作が始まったら、古い削除意図で奪わない。
  if (!canEdit.value
      || !fields?.isConnected
      || fields.closest('[inert]')
      || (document.activeElement !== trigger && document.activeElement !== document.body)) {
    return
  }

  const remaining = Array.from(fields.querySelectorAll<HTMLButtonElement>('.remove-item-button'))
  const target = remaining.slice(index).find(button => !button.disabled)
      ?? remaining.slice(0, index).reverse().find(button => !button.disabled)
      ?? fields.querySelector<HTMLButtonElement>('[data-highlight-add]:not(:disabled)')
  target?.focus({ preventScroll: true })
}
</script>

<template>
  <LoadingOverlay
      ref="loadingOverlay"
      :active="isBusy || placeListQuery.isPending.value"
      :coverage="isSaving ? 'full-screen' : 'below-header'"
      :label="loadingLabel"
  >
    <div class="page edit-page">
      <section
          class="workspace"
          aria-labelledby="edit-title"
          :aria-busy="isBusy">
        <header class="form-page-heading">
          <div>
            <p class="kicker">PLAN YOUR JOURNEY</p>
            <h1 id="edit-title">旅行プランを編集</h1>
          </div>
          <RouterLink
              class="ui-nav-link"
              :to="{ name: RouteName.TravelPlanDetail, params: { id: planId } }"
          >
            編集をやめる
          </RouterLink>
        </header>

        <div v-if="planFindQuery.isError.value"
             ref="planFailure"
             class="message message--error"
             role="alert">
          <span>{{ planFindQuery.uiErrorMessage.value ?? '旅行プランの読み込みに失敗しました。' }}</span>
          <Button
              :disabled="!canRetryPlan"
              @click="retryPlan($event)">
            もう一度読み込む
          </Button>
        </div>

        <form id="travel-plan-content-form"
              class="edit-form"
              @submit.prevent="savePlan">
          <fieldset :disabled="!canEdit">
            <legend class="visually-hidden">編集可能な基本情報</legend>

            <div class="field">
              <label for="edit-plan-title">プラン名</label>
              <input id="edit-plan-title"
                     ref="titleInput"
                     v-model="form.title"
                     required
                     maxlength="80">
            </div>

            <DestinationRegionPicker
                id="edit-destination"
                :layout="RegionPickerLayout.Stacked"
                v-model="form.destinationRegionIds"
                :disabled="!canEdit"
            />

            <div class="edit-form__dates">
              <div class="field">
                <label for="edit-start-date">出発日</label>
                <input id="edit-start-date"
                       v-model="form.startDate"
                       type="date"
                       required
                       @change="orderDates">
              </div>
              <div class="field">
                <label for="edit-end-date">帰着日（任意）</label>
                <input id="edit-end-date"
                       v-model="form.endDate"
                       type="date"
                       @change="orderDates">
              </div>
            </div>

            <div class="field">
              <label for="edit-description">旅程の補足説明</label>
              <textarea
                  id="edit-description"
                  v-model="form.description"
                  rows="4"
                  aria-describedby="description-help"/>
              <p id="description-help" class="edit-form__help">空欄で保存すると、補足説明を解除します。</p>
            </div>

            <fieldset ref="highlightFields" class="edit-form__highlights">
              <legend>旅のハイライト</legend>
              <p v-if="form.highlights.length === 0" class="edit-form__help">ハイライトはありません。</p>
              <div v-for="(_, index) in form.highlights"
                   :key="index"
                   class="edit-form__highlight">
                <div class="field">
                  <label :for="`edit-highlight-${index}`">ハイライト {{ index + 1 }}</label>
                  <input :id="`edit-highlight-${index}`"
                         v-model="form.highlights[index]"
                         required>
                </div>
                <RemoveItemButton
                    :label="`ハイライト ${index + 1} を削除`"
                    :disabled="!canEdit"
                    @click="removeHighlight(index, $event)"
                />
              </div>
              <Button
                  :variant="ButtonVariant.Secondary"
                  data-highlight-add
                  @click="form.highlights.push('')">
                ハイライトを追加
              </Button>
            </fieldset>

          </fieldset>
        </form>
        <div v-if="placeListQuery.isError.value"
             ref="placesFailure"
             class="message message--error"
             role="alert">
          <span>{{ placeListQuery.uiErrorMessage.value ?? '場所の一覧を読み込めませんでした。' }}入力を保持したまま再試行できます。</span>
          <Button
              :disabled="!canRetryPlaces"
              @click="retryPlaces($event)">場所をもう一度読み込む</Button>
        </div>
        <TravelPlanVisitInput
            ref="visitInput"
            v-if="hasPlan && placeListQuery.hasData.value"
            v-model="form.visits"
            :places="placeListQuery.data.value!"
            :can-edit="canEditVisits"
        />
        <div class="edit-form__actions">
          <RouterLink
              class="ui-nav-link"
              :to="{ name: RouteName.TravelPlanDetail, params: { id: planId } }"
          >編集をやめる</RouterLink>
          <Button
              type="submit"
              form="travel-plan-content-form"
              :busy="isBusy"
              :disabled="!canSave">{{ isSaving ? '保存中'
            : '保存する' }}</Button>
        </div>
      </section>
    </div>
  </LoadingOverlay>
</template>

<style scoped>
.edit-page {
  max-width: 1000px;
  padding: 32px 0 80px;
}

.workspace {
  background: var(--paper);
  border-radius: 24px;
  padding: clamp(24px, 5vw, 48px);
}

.form-page-heading { margin-bottom: 32px; }

.kicker { margin-bottom: 8px; }

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  font-weight: 500;
  line-height: 1.3;
  margin: 0;
  overflow-wrap: anywhere;
}

.edit-form fieldset {
  border: 0;
  margin: 0;
  min-width: 0;
  padding: 0;
}

.edit-form > fieldset {
  display: grid;
  gap: 24px;
}

.field {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.edit-form label,
.edit-form legend {
  display: block;
  font-weight: 600;
  margin: 0;
}

.edit-form input,
.edit-form textarea {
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

.edit-form textarea {
  resize: vertical;
}

.edit-form input:focus-visible,
.edit-form textarea:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 2px;
}

.edit-form__dates {
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.edit-form__help {
  color: var(--ink-soft);
  font-size: 0.85rem;
  line-height: 1.6;
  margin: 0;
  overflow-wrap: anywhere;
}

.edit-form fieldset.edit-form__highlights {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
}

.edit-form__highlights > legend { padding: 0 8px; }

.edit-form__highlights > .edit-form__help { margin-bottom: 16px; }

.edit-form__highlight {
  align-items: end;
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.edit-form__highlight .field { flex: 1; }

.edit-form__actions {
  align-items: center;
  border-top: 1px solid var(--line);
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 28px;
  padding-top: 24px;
}

.visually-hidden {
  clip-path: inset(50%);
  height: 1px;
  overflow: hidden;
  position: absolute;
  white-space: nowrap;
  width: 1px;
}

@media (max-width: 560px) {
  .workspace { padding: 18px; }

  .edit-form__dates { grid-template-columns: 1fr; }

  .edit-form fieldset.edit-form__highlights,
  .visit-input { padding: 16px; }
}
</style>
