<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitListUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { UiError } from '~/framework/error/UiError'
import Button from '~/ui/components/Button.vue'
import { ButtonVariant } from '~/ui/components/ButtonVariant'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'

/**
 * Detail / Edit のプラン内容に埋め込む訪問予定の表示・追加 UI。
 * 各 Widget instance が Query / Command / selection を所有し、Page 間で state を共有しない。
 * caller は ID ごとの Page key と明示的な Query key を与え、ID 変更時に instance を作り直す。
 * Content Form とは別の追加操作であり、成功通知の reaction は Page へ委ねる。
 */
const props = withDefaults(defineProps<{
  planId: TravelPlanId
  placesQueryKey: string
  visitsQueryKey: string
  disabled?: boolean
  headingLevel?: 'h2' | 'h3'
}>(), { disabled: false, headingLevel: 'h3' })

const emit = defineEmits<{ added: [] }>()


/* ===== Command / Query Executions ===== */

const placeQuery = createQueryExecution(
  props.placesQueryKey,
  usePlaceListUseCase(),
  () => undefined,
  { initial: 'server' },
)
const visitQuery = createQueryExecution(
  props.visitsQueryKey,
  useTravelPlanVisitListUseCase(),
  () => props.planId,
  { initial: 'server' },
)
const addCommand = createCommandExecution(useTravelPlanVisitAddUseCase())


/* ===== View / Derived State ===== */

const selectedPlaceId = ref('')
const placesById = computed(() => new Map(placeQuery.data.value?.map(place => [place.id, place])))
const hasVisitData = computed(() => placeQuery.hasData.value && visitQuery.hasData.value)
const hasUnknownPlace = computed(() => hasVisitData.value
  && visitQuery.data.value!.some(visit => !placesById.value.has(visit.placeId)))
const errorMessage = computed(() => {
  const error = placeQuery.error.value ?? visitQuery.error.value
  if (error) return UiError.from(error).userMessage
  return hasUnknownPlace.value ? '訪問予定に対応する場所が見つかりません。最新の状態を読み直してください。' : undefined
})
const canDisplayVisits = computed(() => hasVisitData.value && !errorMessage.value)
const visitPlaces = computed(() => visitQuery.data.value
  ?.map(visit => placesById.value.get(visit.placeId))
  .filter(place => place !== undefined) ?? [])
const availablePlaces = computed(() => canDisplayVisits.value
  ? placeQuery.data.value!.filter(place => !visitQuery.data.value!.some(visit => visit.placeId === place.id))
  : [])
const selectedPlace = computed(() => availablePlaces.value.find(place => place.id === selectedPlaceId.value))
const isAdding = computed(() => addCommand.isPending.value)
const isPending = computed(() => placeQuery.isPending.value || visitQuery.isPending.value || isAdding.value)
const isLoading = computed(() => isPending.value && !hasVisitData.value)
const canAdd = computed(() => !props.disabled
  && placeQuery.isSuccess.value && visitQuery.isSuccess.value
  && !isPending.value && !errorMessage.value && selectedPlace.value !== undefined)
const addErrorMessage = computed(() => addCommand.error.value ? UiError.from(addCommand.error.value).userMessage : undefined)


/* ===== Synchronization / Reactions ===== */

addCommand.watch({
  onSuccess() {
    selectedPlaceId.value = ''
    emit('added')
    void visitQuery.refresh()
  },
})


/* ===== Actions ===== */

async function refreshVisits(): Promise<void> {
  if (!props.disabled && !isPending.value) {
    await Promise.all([placeQuery.refresh(), visitQuery.refresh()])
  }
}

async function addVisit(): Promise<void> {

  // DOM disabled を迂回した submit でも、未取得 / refresh 中 / 既登録の候補を送信しない。
  const place = selectedPlace.value
  if (!canAdd.value || place === undefined) {
    return
  }
  addCommand.clear()
  await addCommand.execute(props.planId, place.id)
}
</script>

<template>
  <section class="plan-visits" aria-labelledby="visit-title" :aria-busy="isPending">
    <header class="plan-visits__heading">
      <component :is="headingLevel" id="visit-title">訪問予定の場所</component>
      <RouterLink class="text-button" :to="{ name: 'place-list' }">場所の一覧を見る</RouterLink>
    </header>
    <div v-if="errorMessage" class="message message--error" role="alert">
      <span>{{ errorMessage }}</span>
      <Button :busy="isPending" :disabled="disabled" @click="refreshVisits">場所と訪問予定をもう一度読み込む</Button>
    </div>
    <p v-if="isLoading" role="status">場所と訪問予定を読み込んでいます…</p>
    <LoadingOverlay :active="isPending && canDisplayVisits" label="訪問予定を更新しています…">
      <template v-if="canDisplayVisits">
        <p v-if="visitPlaces.length === 0" class="plan-visits__empty">訪問予定はまだありません。</p>
        <ul v-else class="plan-visits__list" aria-label="訪問予定">
          <li v-for="place in visitPlaces" :key="place.id">
            <strong>{{ place.name }}</strong><span>{{ place.locality }}</span>
          </li>
        </ul>
      </template>
      <form class="visit-form" @submit.prevent="addVisit">
        <fieldset :disabled="disabled || isPending || !canDisplayVisits">
          <label for="visit-place">訪問予定に追加する場所</label>
          <select id="visit-place" v-model="selectedPlaceId" required aria-describedby="visit-add-help">
            <option value="" disabled>場所を選択してください</option>
            <option v-for="place in availablePlaces" :key="place.id" :value="place.id">{{ place.name }}（{{ place.locality }}）</option>
          </select>
          <p id="visit-add-help" class="plan-visits__help">追加すると、訪問予定にすぐ反映されます。</p>
          <p v-if="canDisplayVisits && availablePlaces.length === 0">登録された場所はすべて訪問予定に追加されています。</p>
          <Button type="submit" :disabled="!canAdd" :busy="isAdding">訪問予定に追加</Button>
        </fieldset>
      </form>
    </LoadingOverlay>
    <div v-if="addErrorMessage" class="message message--error" role="alert">{{ addErrorMessage }}</div>
    <Button :variant="ButtonVariant.Secondary" :busy="isPending" :disabled="disabled" @click="refreshVisits">訪問予定を更新</Button>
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
  background: var(--paper-deep);
  border-radius: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  overflow-wrap: anywhere;
  padding: 16px;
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
