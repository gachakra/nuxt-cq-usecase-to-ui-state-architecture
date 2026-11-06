<script setup lang="ts">
import { definePageMeta, navigateTo, useHead } from '#imports'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import { useTravelPlanCreateUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { useLoadingLabel } from '~/ui/support/feedback/useLoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { RouteName } from '~/ui/support/navigation/RouteName'
import TravelPlanVisitInput from '~/ui/components/TravelPlanVisitInput.vue'


/* ===== Meta ===== */

definePageMeta({ name: 'travel-plan-create' })
useHead({ title: '旅行プランを作成 — Michi' })


/* ===== Dependencies ===== */

const toast = Toast.use()
const tracking = useTracking()


/* ===== Command / Query Executions ===== */

const placeQuery = createQueryExecution(
    'travel-plan:create:places',
    usePlaceListUseCase(),
    () => undefined,
    { initial: 'server' },
)

const createCommand = createCommandExecution(useTravelPlanCreateUseCase())


/* ===== View Model / Derived State ===== */

const form = ref(TravelPlanContentForm.new())

const loadingLabel = useLoadingLabel({
    TravelPlanSave: [createCommand.isPending],
    PlaceFetch:     [placeQuery.isPending],
})

const isCreating = computed(() => createCommand.isPending.value)

// 作成成功後は navigation 完了を待つ間も再送しない。別の完了済み flag は持たない。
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


/* ===== Synchronization / Reactions ===== */

placeQuery.watch({
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
})

createCommand.watch({
    onSuccess(created) {
      // 共通 data ref の後続上書きに依存せず、この invocation が作成した ID で移動する。
      // Command 自体は SSR を隠蔽しないため、navigation は利用側で browser に限定する。
      if (import.meta.server) {
        return
      }

      tracking.planCreateSucceeded()
      toast.success('旅行プランを作成しました。')

      void navigateTo({ name: RouteName.TravelPlanDetail, params: { id: created.id } })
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

async function retryPlaces(): Promise<void> {
  if (!canRetryPlaces.value) {
    return
  }
  await placeQuery.refresh()
}

function orderDates(): void {
  form.value = TravelPlanContentForm.orderDates(form.value)
}

function onVisitAdded(): void {
  tracking.planCreateVisitAdded()
}
</script>

<template>
  <LoadingOverlay
      :active="isCreating || placeQuery.isPending.value"
      full-screen
      :label="loadingLabel"
  >
    <div class="page create-page">
      <RouterLink class="ui-nav-link" :to="{ name: RouteName.TravelPlanList }">旅行プラン一覧へ戻る</RouterLink>
      <section class="workspace" aria-labelledby="create-title">
        <p class="kicker">A NEW JOURNEY</p>
        <h1 id="create-title">旅行プランを作成</h1>
        <p>旅の基本情報を入力してください。</p>
        <form class="create-form" @submit.prevent="createPlan">
          <fieldset :disabled="!canEdit">
            <legend class="sr-only">新しい旅行プランの基本情報</legend>
            <div class="field">
              <label for="create-plan-title">プラン名</label>
              <input id="create-plan-title"
                     v-model="form.title"
                     type="text"
                     maxlength="80"
                     required>
            </div>
            <div class="field">
              <label for="create-destination">行き先</label>
              <input id="create-destination"
                     v-model="form.destination"
                     type="text"
                     required>
            </div>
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
                <label for="create-end-date">帰着日</label>
                <input id="create-end-date"
                       v-model="form.endDate"
                       type="date"
                       required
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
            <div class="highlights">
              <p>旅のハイライト</p>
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
                    @click="form.highlights.splice(index, 1)"
                />
              </div>
              <Button
                  type="button"
                  :variant="ButtonVariant.Secondary"
                  @click="form.highlights.push('')">
                ハイライトを追加</Button>
            </div>
          </fieldset>
          <div v-if="placeQuery.isError.value"
               class="message message--error"
               role="alert">
            <span>場所の一覧を読み込めませんでした。入力を保持したまま再試行できます。</span>
            <Button
                :disabled="!canRetryPlaces"
                @click="retryPlaces">場所をもう一度読み込む</Button>
          </div>
          <TravelPlanVisitInput
              v-if="placeQuery.hasData.value"
              v-model="form.visits"
              :places="placeQuery.data.value!"
              :can-edit="canEditVisits"
              @visit-added="onVisitAdded"
          />
          <Button
              class="create-form__submit"
              type="submit"
              :disabled="!canCreate"
              :busy="isCreating">作成する</Button>
        </form>
      </section>
    </div>
  </LoadingOverlay>
</template>

<style scoped>
.create-page {
  max-width: 980px;
  margin: 0 auto;
  padding: 32px 24px 72px;
}

.workspace {
  margin-top: 28px;
  padding: clamp(24px, 5vw, 48px);
  background: var(--paper);
  border-radius: 24px;
}

h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 500;
}

.kicker {
  color: var(--ink-soft);
}

fieldset {
  border: 0;
  padding: 0;
  min-width: 0;
  display: grid;
  gap: 24px;
}

.create-form {
  margin-top: 32px;
}

.create-form__submit {
  margin-top: 24px;
}

.field {
  display: grid;
  gap: 8px;
  min-width: 0;
}

input, textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 12px;
  font: inherit;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--paper);
  color: inherit;
}

.date-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 20px;
}

.highlights {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
}

.highlights > p {
  font-weight: 600;
  margin: 0 0 20px;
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
  .create-page { padding-inline: 0; }

  .workspace { padding: 18px; }

  .highlights,
  .create-form .visit-input { padding: 16px; }
}
</style>
