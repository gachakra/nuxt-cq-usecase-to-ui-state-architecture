<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import Button from '~/ui/parts/Button.vue'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import { RouteName } from '~/ui/navigation/RouteName'

/**
 * Detail Page の訪問予定領域。表示用 data / availability / Action は親が所有する。
 * selection だけをこの Component instance 内に保持し、Query / Command / Toast は構築しない。
 * 追加成功時の選択解除はその Action の結果に従い、失敗時は選択を維持する。
 */
const props = withDefaults(defineProps<{
  visitPlaces: readonly Place[]
  availablePlaces: readonly Place[]
  canDisplayVisits: boolean
  hasPlaceError: boolean
  hasUnknownPlace: boolean
  isPending: boolean
  isLoading: boolean
  isAdding: boolean
  canEditVisits: boolean
  canRetryPlaces: boolean
  canAddVisit: (placeId: PlaceId | undefined) => boolean
  canRemoveVisit: (placeId: PlaceId) => boolean
  addVisit: (placeId: PlaceId) => Promise<boolean>
  removeVisit: (placeId: PlaceId) => Promise<void>
  retryPlaces: () => Promise<void>
  headingLevel?: 'h2' | 'h3'
}>(), { headingLevel: 'h3' })

const selectedPlaceId = ref('')
const selectedPlace = computed(() => props.availablePlaces
  .find(place => place.id === selectedPlaceId.value))

async function addSelectedVisit(): Promise<void> {

  const place = selectedPlace.value
  if (!place || !props.canAddVisit(place.id)) {
    return
  }

  if (await props.addVisit(place.id)) {
    selectedPlaceId.value = ''
  }
}
</script>

<template>
  <section class="plan-visits" aria-labelledby="visit-title" :aria-busy="isPending">
    <header class="plan-visits__heading">
      <component :is="headingLevel" id="visit-title">訪問予定の場所</component>
      <RouterLink class="text-button" :to="{ name: RouteName.PlaceList }">場所の一覧を見る</RouterLink>
    </header>
    <div v-if="hasPlaceError || hasUnknownPlace" class="message message--error" role="alert">
      <span>{{ hasUnknownPlace ? '訪問予定に対応する場所を確認できません。場所を読み直してください。' : '場所の一覧を読み込めませんでした。' }}</span>
      <Button :disabled="!canRetryPlaces" @click="retryPlaces">場所をもう一度読み込む</Button>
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
      <form class="visit-form" @submit.prevent="addSelectedVisit">
        <fieldset :disabled="!canEditVisits">
          <label for="visit-place">訪問予定に追加する場所</label>
          <select id="visit-place" v-model="selectedPlaceId" required aria-describedby="visit-add-help">
            <option value="" disabled>場所を選択してください</option>
            <option v-for="place in availablePlaces" :key="place.id" :value="place.id">{{ place.name }}（{{ place.locality }}）</option>
          </select>
          <p id="visit-add-help" class="plan-visits__help">追加・削除は、訪問予定にすぐ反映されます。</p>
          <p v-if="canDisplayVisits && availablePlaces.length === 0">登録された場所はすべて訪問予定に追加されています。</p>
          <Button type="submit" :disabled="!canAddVisit(selectedPlace?.id)" :busy="isAdding">訪問予定に追加</Button>
        </fieldset>
      </form>
    </LoadingOverlay>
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
