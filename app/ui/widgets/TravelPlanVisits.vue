<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitRemoveUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitRemoveUseCase'
import type { TravelPlanVisit } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import Button from '~/ui/components/Button.vue'
import { ButtonVariant } from '~/ui/components/ButtonVariant'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'

/**
 * Detail の即時保存 UI。Visit の表示元は親 Page の TravelPlan Query に限定する。
 * Widget は Place Query / 個別 Command / selection を所有し、Page 間で state を共有しない。
 * caller は ID ごとの Page key と明示的な Query key を与え、ID 変更時に instance を作り直す。
 * Content Form とは別の関係操作であり、成功通知の reaction は Page へ委ねる。
 */
const props = withDefaults(defineProps<{
  planId: TravelPlanId
  placesQueryKey: string
  visits: readonly TravelPlanVisit[]
  disabled?: boolean
  headingLevel?: 'h2' | 'h3'
}>(), { disabled: false, headingLevel: 'h3' })

const emit = defineEmits<{ added: [], removed: [], refresh: [] }>()


/* ===== Command / Query Executions ===== */

const placeQuery = createQueryExecution(
  props.placesQueryKey,
  usePlaceListUseCase(),
  () => undefined,
  { initial: 'server' },
)
const addVisitCommand = createCommandExecution(useTravelPlanVisitAddUseCase())
const removeVisitCommand = createCommandExecution(useTravelPlanVisitRemoveUseCase())


/* ===== View / Derived State ===== */

const selectedPlaceId = ref('')

const queryErrorMessage = ref<string>()
const visitCommandErrorMessage = ref<string>()

const placesById = computed(() => new Map(placeQuery.data
    .value
    ?.map(place => [place.id, place])))

const hasVisitData = computed(() => placeQuery.hasData.value)

const hasUnknownPlace = computed(() => (
  hasVisitData.value
  && props.visits
      .some(visit => !placesById.value.has(visit.placeId))
))

const canDisplayVisits = computed(() => (
  hasVisitData.value
  && !queryErrorMessage.value
  && !hasUnknownPlace.value
))

const visitPlaces = computed(() => props.visits
    .map(visit => placesById.value.get(visit.placeId))
    .filter(place => place !== undefined))

const availablePlaces = computed(() => canDisplayVisits.value
  ? placeQuery.data
        .value!
        .filter(place => !props.visits
        .some(visit => visit.placeId === place.id))
  : [])

const selectedPlace = computed(() => availablePlaces.value
    .find(place => place.id === selectedPlaceId.value))

const isAdding = computed(() => addVisitCommand.isPending.value)

const isPending = computed(() => (
  placeQuery.isPending.value
  || isAdding.value
  || removeVisitCommand.isPending.value
))

const isLoading = computed(() => isPending.value && !hasVisitData.value)

const canEditVisits = computed(() => (
  !props.disabled
  && placeQuery.isSuccess.value
  && !isPending.value
  && !queryErrorMessage.value
  && !hasUnknownPlace.value
))

const canRefreshVisits = computed(() => !props.disabled && !isPending.value)

function canAddVisit(place: Place | undefined): place is Place {
  return canEditVisits.value && place !== undefined
}

function canRemoveVisit(placeId: TravelPlanVisit['placeId']): boolean {
  return canEditVisits.value && props.visits.some(visit => visit.placeId === placeId)
}


/* ===== Synchronization / Reactions ===== */

placeQuery.watch({
  onDataUpdated() {
    queryErrorMessage.value = undefined
  },
  onFailure(error) {
    queryErrorMessage.value = error.userMessage
  },
})

addVisitCommand.watch({
  onSuccess() {
    selectedPlaceId.value = ''
    emit('added')
  },
  onFailure(error) {
    visitCommandErrorMessage.value = error.userMessage
  },
})

removeVisitCommand.watch({
  onSuccess() {
    emit('removed')
  },
  onFailure(error) {
    visitCommandErrorMessage.value = error.userMessage
  },
})


/* ===== Actions ===== */

async function refreshVisits(): Promise<void> {
  if (!canRefreshVisits.value) {
    return
  }
  queryErrorMessage.value = undefined
  emit('refresh')
  await placeQuery.refresh()
}

async function addVisit(): Promise<void> {

  const place = selectedPlace.value
  if (!canAddVisit(place)) {
    return
  }
  visitCommandErrorMessage.value = undefined
  addVisitCommand.clear()
  removeVisitCommand.clear()
  await addVisitCommand.execute(props.planId, place.id)
}

async function removeVisit(placeId: TravelPlanVisit['placeId']): Promise<void> {
  if (!canRemoveVisit(placeId)) {
    return
  }

  visitCommandErrorMessage.value = undefined

  addVisitCommand.clear()
  removeVisitCommand.clear()
  await removeVisitCommand.execute(props.planId, placeId)
}
</script>

<template>
  <section class="plan-visits" aria-labelledby="visit-title" :aria-busy="isPending">
    <header class="plan-visits__heading">
      <component :is="headingLevel" id="visit-title">訪問予定の場所</component>
      <RouterLink class="text-button" :to="{ name: 'place-list' }">場所の一覧を見る</RouterLink>
    </header>
    <div v-if="queryErrorMessage || hasUnknownPlace" class="message message--error" role="alert">
      <span>{{ queryErrorMessage ?? '訪問予定に対応する場所が見つかりません。最新の状態を読み直してください。' }}</span>
      <Button :busy="isPending" :disabled="!canRefreshVisits" @click="refreshVisits">場所と訪問予定をもう一度読み込む</Button>
    </div>
    <p v-if="isLoading" role="status">場所と訪問予定を読み込んでいます…</p>
    <LoadingOverlay :active="isPending && canDisplayVisits" label="訪問予定を更新しています…">
      <template v-if="canDisplayVisits">
        <p v-if="visitPlaces.length === 0" class="plan-visits__empty">訪問予定はまだありません。</p>
        <ul v-else class="plan-visits__list" aria-label="訪問予定">
          <li v-for="place in visitPlaces" :key="place.id">
            <div class="plan-visits__place"><strong>{{ place.name }}</strong><span>{{ place.locality }}</span></div>
            <button
              class="plan-visits__remove"
              type="button"
              :aria-label="`${place.name}を訪問予定から削除`"
              :disabled="!canRemoveVisit(place.id)"
              @click="removeVisit(place.id)"
            ><span aria-hidden="true">×</span></button>
          </li>
        </ul>
      </template>
      <form class="visit-form" @submit.prevent="addVisit">
        <fieldset :disabled="!canEditVisits">
          <label for="visit-place">訪問予定に追加する場所</label>
          <select id="visit-place" v-model="selectedPlaceId" required aria-describedby="visit-add-help">
            <option value="" disabled>場所を選択してください</option>
            <option v-for="place in availablePlaces" :key="place.id" :value="place.id">{{ place.name }}（{{ place.locality }}）</option>
          </select>
          <p id="visit-add-help" class="plan-visits__help">追加・削除は、訪問予定にすぐ反映されます。</p>
          <p v-if="canDisplayVisits && availablePlaces.length === 0">登録された場所はすべて訪問予定に追加されています。</p>
          <Button type="submit" :disabled="!canAddVisit(selectedPlace)" :busy="isAdding">訪問予定に追加</Button>
        </fieldset>
      </form>
    </LoadingOverlay>
    <div v-if="visitCommandErrorMessage" class="message message--error" role="alert">{{ visitCommandErrorMessage }}</div>
    <Button :variant="ButtonVariant.Secondary" :busy="isPending" :disabled="!canRefreshVisits" @click="refreshVisits">訪問予定を更新</Button>
  </section>
</template>

<style scoped>
.plan-visits {
  border-top: 1px solid var(--line);
  margin-top: 32px;
  padding-top: 24px;
}

.plan-visits__heading {
  align-items: baseline;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  margin-bottom: 20px;
}

.plan-visits__heading h2,
.plan-visits__heading h3 {
  color: var(--ink-soft);
  font-size: 1rem;
  margin: 0;
}

.plan-visits__list {
  display: grid;
  gap: 16px;
  list-style: none;
  padding: 0;
}

.plan-visits__list li {
  align-items: center;
  background: var(--paper-deep);
  border-radius: 12px;
  display: flex;
  gap: 12px;
  justify-content: space-between;
  overflow-wrap: anywhere;
  padding: 16px;
}

.plan-visits__place {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.plan-visits__remove {
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--ink-soft);
  cursor: pointer;
  flex: 0 0 40px;
  font: inherit;
  font-size: 1.4rem;
  height: 40px;
}

.plan-visits__remove:disabled {
  cursor: default;
  opacity: 0.5;
}

.plan-visits__list span,
.plan-visits__help {
  color: var(--ink-soft);
}

.plan-visits__help {
  font-size: 0.85rem;
  margin: 0;
}

.visit-form {
  margin: 24px 0;
}

.visit-form fieldset {
  border: 0;
  display: grid;
  gap: 16px;
  min-width: 0;
  padding: 0;
}

.visit-form select {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 8px;
  font: inherit;
  min-width: 0;
  padding: 12px;
  width: 100%;
}
</style>
