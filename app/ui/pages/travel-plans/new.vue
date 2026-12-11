<script setup lang="ts">
import { definePageMeta, navigateTo, useHead, useRoute } from '#imports'
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { useTravelPlanStartFormState } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/states/useTravelPlanStartFormState'
import { TravelPlanStartForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanStartForm'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import { useTravelPlanCreateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import TravelPlanVisitInput from '~/ui/components/TravelPlanVisitInput.vue'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { useLoadingLabel } from '~/ui/support/feedback/useLoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'
import { useKeyboardRetryFocus } from '~/ui/support/interaction/useKeyboardRetryFocus'
import { readDestinationRegionQuery } from '~/ui/support/navigation/readDestinationRegionQuery'
import { RouteName } from '~/ui/support/navigation/RouteName'
import DestinationRegionPicker from '~/ui/widgets/DestinationRegionPicker/DestinationRegionPicker.vue'
import { RegionPickerLayout } from '~/ui/widgets/DestinationRegionPicker/RegionPickerLayout'


/* ===== Meta ===== */

definePageMeta({ name: 'travel-plan-create' })
useHead({ title: '旅行プランを作成' })


/* ===== Dependencies ===== */

const toast = Toast.use()
const tracking = useTracking()


/* ===== Inputs ===== */

// URL は初期化時にだけ読む。その後に保存されるのは、このページの Form にある選択。
const initialRegionIds = readDestinationRegionQuery(useRoute().query.region)


/* ===== Command / Query Executions ===== */

const placeQuery = createQueryExecution(
    'travel-plan:create:places',
    usePlaceListUseCase(),
    () => undefined,
    { initial: 'server' },
)

const createCommand = createCommandExecution(useTravelPlanCreateUseCase())


/* ===== View Model / Derived State ===== */

const travelPlanStartForm = useTravelPlanStartFormState()
const form = ref(TravelPlanContentForm.new(initialRegionIds))
let titleInitializationFinished = initialRegionIds.length > 0

// 保存後の Navigation は Page が所有し、完了までは Header を含めて操作を止める。
const isNavigatingAfterCreate = ref(false)
const isCreating = computed(() => createCommand.isPending.value || isNavigatingAfterCreate.value)

const loadingLabel = useLoadingLabel({
  TravelPlanSave: [isCreating],
  PlaceFetch:     [placeQuery.isPending],
})

// 作成成功後は再送しない。
const canEdit = computed(() => (
    !isCreating.value
    && !createCommand.isSuccess.value
))
const canEditVisits = computed(() => canEdit.value && placeQuery.isSuccess.value)

// 入力と異なり、取得失敗後も再試行できる。
const canRetryPlaces = computed(() => canEdit.value && placeQuery.isError.value)

const canCreate = computed(() => (
    canEditVisits.value
    && TravelPlanContentForm.isValid(form.value)
    && form.value.visits.every(visit => placeQuery.data.value?.some(place => place.id === visit.placeId))
))


/* ===== Highlight Removal Focus ===== */

const highlightFields = ref<HTMLElement>()
let highlightFocusIntent: { readonly trigger: HTMLElement } | undefined


/* ===== Local Retry Focus ===== */

const loadingOverlay = ref<InstanceType<typeof LoadingOverlay>>()
const visitInput = ref<InstanceType<typeof TravelPlanVisitInput>>()
const placesFailure = ref<HTMLElement>()
const retryWithFocus = useKeyboardRetryFocus(() => loadingOverlay.value)


/* ===== Synchronization / Reactions ===== */

placeQuery.watch({
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})

createCommand.watch({
  async onSuccess(created) {
    // 共通 data ref の後続上書きに依存せず、この invocation が作成した ID で移動する。
    // Command 自体は SSR を隠蔽しないため、navigation は利用側で browser に限定する。
    if (import.meta.server) {
      return
    }

    // 成功した作成だけで Home の開始入力を初期化する。失敗・中止・Create 内の編集は共有しない。
    travelPlanStartForm.value = TravelPlanStartForm.new()
    tracking.planCreateSucceeded()
    toast.success('旅行プランを作成しました。')

    isNavigatingAfterCreate.value = true
    try {
      await navigateTo({ name: RouteName.TravelPlanDetail, params: { id: created.id } })
    }
    finally {
      isNavigatingAfterCreate.value = false
    }
  },
  onFailure(error) {
    if (import.meta.client) {
      toast.error(error)
    }
  },
})


/* ===== Actions ===== */

async function createPlan(): Promise<void> {
  if (!canCreate.value) {
    return
  }
  tracking.planCreateRequested()
  await createCommand.execute(TravelPlanContentForm.toInput(form.value))
}

async function retryPlaces(event: MouseEvent): Promise<void> {

  if (!canRetryPlaces.value) {
    return
  }

  await retryWithFocus(event, () => placeQuery.refresh(), () => {
    if (canRetryPlaces.value) {
      placesFailure.value?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
    }
    else if (canEditVisits.value) {
      visitInput.value?.focusForAdding()
    }
  })
}

function finishTitleInitialization(): void {
  titleInitializationFinished = true
}

function changeDestinationRegions(ids: RegionId[]): void {

  if (!canEdit.value) {
    return
  }

  form.value.destinationRegionIds = ids

  // 直接アクセス時も最初の選択で初期値を作る。手入力・消去した後は地域を変えても保持する。
  if (!titleInitializationFinished && ids.length > 0) {
    form.value.title = TravelPlanContentForm.initialTitle(ids)
    finishTitleInitialization()
  }
}

function orderDates(): void {
  form.value = TravelPlanContentForm.orderDates(form.value)
}

function onVisitAdded(): void {
  tracking.planCreateVisitAdded()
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
      :active="isCreating || placeQuery.isPending.value"
      :coverage="isCreating ? 'full-screen' : 'below-header'"
      :label="loadingLabel"
  >
    <div class="page create-page">
      <section class="workspace" aria-labelledby="create-title">
        <header class="form-page-heading">
          <div>
            <p class="kicker">A NEW JOURNEY</p>
            <h1 id="create-title">旅行プランを作成</h1>
            <p class="create-page__intro">旅の基本情報を入力してください。</p>
          </div>
          <RouterLink class="ui-nav-link" :to="{ name: RouteName.TravelPlanList }">
            作成をやめる
          </RouterLink>
        </header>
        <form class="create-form" @submit.prevent="createPlan">
          <fieldset :disabled="!canEdit">
            <legend class="sr-only">新しい旅行プランの基本情報</legend>
            <div class="field">
              <label for="create-plan-title">プラン名</label>
              <input id="create-plan-title"
                     v-model="form.title"
                     type="text"
                     maxlength="80"
                     required
                     @input="finishTitleInitialization">
            </div>
            <DestinationRegionPicker
                id="create-destination"
                :layout="RegionPickerLayout.Stacked"
                :model-value="form.destinationRegionIds"
                :disabled="!canEdit"
                @update:model-value="changeDestinationRegions"
            />
            <div class="date-fields">
              <div class="field">
                <label for="create-start-date">出発日</label>
                <input id="create-start-date"
                       v-model="form.startDate"
                       type="date"
                       required
                       @change="orderDates">
              </div>
              <div class="field">
                <label for="create-end-date">帰着日（任意）</label>
                <input id="create-end-date"
                       v-model="form.endDate"
                       type="date"
                       @change="orderDates">
              </div>
            </div>
            <div class="field">
              <label for="create-description">旅程の補足説明</label>
              <textarea
                  id="create-description"
                  v-model="form.description"
                  rows="4"/>
            </div>
            <fieldset ref="highlightFields" class="highlights">
              <legend>旅のハイライト</legend>
              <div v-for="(_, index) in form.highlights"
                   :key="index"
                   class="highlight-field">
                <div class="field">
                  <label :for="`create-highlight-${index}`">ハイライト {{ index + 1 }}</label>
                  <input :id="`create-highlight-${index}`"
                         v-model="form.highlights[index]"
                         type="text"
                         required>
                </div>
                <RemoveItemButton
                    :label="`ハイライト ${index + 1} を削除`"
                    :disabled="!canEdit"
                    @click="removeHighlight(index, $event)"
                />
              </div>
              <Button
                  type="button"
                  :variant="ButtonVariant.Secondary"
                  data-highlight-add
                  @click="form.highlights.push('')">
                ハイライトを追加</Button>
            </fieldset>
          </fieldset>
          <div v-if="placeQuery.isError.value"
               ref="placesFailure"
               class="message message--error"
               role="alert">
            <span>{{ placeQuery.uiErrorMessage.value ?? '場所の一覧を読み込めませんでした。' }}入力を保持したまま再試行できます。</span>
            <Button
                :disabled="!canRetryPlaces"
                @click="retryPlaces($event)">場所をもう一度読み込む</Button>
          </div>
          <TravelPlanVisitInput
              ref="visitInput"
              v-if="placeQuery.hasData.value"
              v-model="form.visits"
              :places="placeQuery.data.value!"
              :can-edit="canEditVisits"
              @visit-added="onVisitAdded"
          />
          <div class="create-form__actions">
            <RouterLink class="ui-nav-link" :to="{ name: RouteName.TravelPlanList }">作成をやめる</RouterLink>
            <Button
                class="create-form__submit"
                type="submit"
                :disabled="!canCreate"
                :busy="isCreating">作成する</Button>
          </div>
        </form>
      </section>
    </div>
  </LoadingOverlay>
</template>

<style scoped>
.create-page {
  max-width: 1000px;
  margin: 0 auto;
  padding: 32px 0 80px;
}

.workspace {
  padding: clamp(24px, 5vw, 48px);
  background: var(--paper);
  border-radius: 24px;
}

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  font-weight: 500;
  line-height: 1.3;
  margin: 0;
  overflow-wrap: anywhere;
}

.kicker {
  color: var(--ink-soft);
  margin-bottom: 8px;
}

.create-page__intro {
  color: var(--ink-soft);
  line-height: 1.8;
  margin: 16px 0 0;
}

.create-form fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}

.create-form > fieldset {
  display: grid;
  gap: 24px;
}

.create-form { margin-top: 32px; }

.create-form__actions {
  align-items: center;
  border-top: 1px solid var(--line);
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 28px;
  padding-top: 24px;
}

.field {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.field > label { font-weight: 600; }

input, textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 12px;
  font: inherit;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--cream);
  color: inherit;
  min-height: 46px;
  min-width: 0;
}

input:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 2px;
}

textarea { resize: vertical; }

.date-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.create-form fieldset.highlights {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
}

.highlights > legend {
  font-weight: 600;
  padding: 0 8px;
}

.highlight-field {
  display: flex;
  align-items: end;
  gap: 12px;
  margin-bottom: 16px;
}

.highlight-field .field {
  flex: 1;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 560px) {
  .workspace { padding: 18px; }

  .date-fields { grid-template-columns: 1fr; }

  .create-form fieldset.highlights,
  .create-form .visit-input { padding: 16px; }
}
</style>
