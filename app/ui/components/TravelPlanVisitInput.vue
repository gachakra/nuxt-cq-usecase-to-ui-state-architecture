<script setup lang="ts">
import { computed, ref } from 'vue'

import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { TravelPlanVisitInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitInput'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

/**
 * Create / Edit の未保存 Visit 入力。取得と保存は Page が所有し、この Component は通信しない。
 * 選択変更は親 Form へ返し、基本情報と同じ保存操作で確定する。
 * 取得失敗からの Retry は Page が所有し、この入力 Widget は通信操作を公開しない。
 */
const props = defineProps<{
    modelValue: readonly TravelPlanVisitInput[]
    places:     readonly Place[]
    canEdit:    boolean
}>()

const emit = defineEmits<{
    'update:modelValue': [value: TravelPlanVisitInput[]]
    visitAdded: []
}>()
const selectedPlaceId = ref('')

const availablePlaces = computed(() => props.places
    .filter(place => !props.modelValue.some(visit => visit.placeId === place.id)))

const selectedPlace = computed(() => availablePlaces.value
    .find(place => place.id === selectedPlaceId.value))

const visitPlaces = computed(() => props.modelValue
    .map(visit => ({ id: visit.placeId, name: props.places.find(place => place.id === visit.placeId)?.name })))

function canAddVisit(place: Place | undefined): place is Place {
  return props.canEdit && place !== undefined
}

function canRemoveVisit(placeId: PlaceId): boolean {
  return props.canEdit && props.modelValue.some(visit => visit.placeId === placeId)
}

function addVisit(): void {

  const place = selectedPlace.value
  if (!canAddVisit(place)) {
    return
  }
  emit('update:modelValue', [...props.modelValue, { placeId: place.id }])
  emit('visitAdded')
  selectedPlaceId.value = ''
}

function removeVisit(placeId: PlaceId): void {
  if (!canRemoveVisit(placeId)) {
    return
  }
  emit('update:modelValue', props.modelValue.filter(visit => visit.placeId !== placeId))
}

</script>

<template>
  <section
      class="visit-input"
      aria-labelledby="visit-input-title"
  >
    <h2 id="visit-input-title">訪問予定の場所</h2>
    <p id="visit-input-help">場所の追加・削除は、プランと一緒に保存されます。</p>
    <p v-if="visitPlaces.length === 0">訪問予定はまだありません。</p>
    <ul v-else
        aria-label="訪問予定"
    >
      <li v-for="place in visitPlaces"
          :key="place.id"
      >
        <span>{{ place.name ?? '取得できない場所' }}</span>
        <button
            type="button"
            :disabled="!canRemoveVisit(place.id)"
            :aria-label="`${place.name ?? '取得できない場所'}を訪問予定から削除`"
            @click="removeVisit(place.id)"
        >
          <span aria-hidden="true">×</span>
        </button>
      </li>
    </ul>
    <div v-if="visitPlaces.some(place => place.name === undefined)"
         class="message message--error"
         role="alert"
    >
      <span>訪問予定に対応する場所が見つかりません。該当する選択を削除してから保存してください。</span>
    </div>
    <div class="visit-input__add">
      <label for="visit-place">訪問予定に追加する場所</label>
      <select
          id="visit-place"
          v-model="selectedPlaceId"
          :disabled="!canEdit"
          aria-describedby="visit-input-help"
      >
        <option value="" disabled>場所を選択してください</option>
        <option
            v-for="place in availablePlaces"
            :key="place.id"
            :value="place.id"
        >
          {{ place.name }}（{{ place.locality }}）
        </option>
      </select>
      <Button
          :variant="ButtonVariant.Secondary"
          :disabled="!canAddVisit(selectedPlace)"
          @click="addVisit"
      >
        訪問予定に追加
      </Button>
    </div>
  </section>
</template>

<style scoped>
.visit-input {
  background: var(--cream);
  display: grid;
  gap: 16px;
  margin-top: 32px;
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: 16px;
}

.visit-input h2,
.visit-input p { margin: 0; }

.visit-input ul {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.visit-input li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.visit-input li button {
  min-width: 44px;
  min-height: 44px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 1.4rem;
  cursor: pointer;
}

.visit-input button:disabled {
  opacity: 0.5;
  cursor: default;
}

.visit-input button:focus-visible,
.visit-input select:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 2px;
}

.visit-input__add {
  display: grid;
  gap: 12px;
}

.visit-input select {
  width: 100%;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--paper);
  color: inherit;
  font: inherit;
}
</style>
