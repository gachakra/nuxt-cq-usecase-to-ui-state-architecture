<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TravelPlanVisitWithPlace } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitWithPlace'
import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

/**
 * Detail Page の訪問予定領域。表示用 data / availability / Action は親が所有する。
 * selection だけをこの Component instance 内に保持し、Query / Command / Toast は構築しない。
 * 追加成功時の選択解除はその Action の結果に従い、失敗時は選択を維持する。
 */
const props = withDefaults(defineProps<{
    visits:          readonly TravelPlanVisitWithPlace[] | undefined
    availablePlaces: readonly Place[]
    hasPlaceError:   boolean
    canAddVisits:    boolean
    canRetryPlaces:  boolean
    canAddVisit:     (placeId: PlaceId | undefined) => boolean
    canRemoveVisit:  (visitId: TravelPlanVisitId) => boolean
    addVisit:        (placeId: PlaceId) => Promise<boolean>
    removeVisit:     (visitId: TravelPlanVisitId) => Promise<void>
    retryPlaces:     () => Promise<void>
    headingLevel?:   'h2' | 'h3'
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
  <section
      class="plan-visits"
      aria-labelledby="visit-title"
  >
    <header class="plan-visits__heading">
      <component
          :is="headingLevel"
          id="visit-title"
      >
        訪問予定の場所
      </component>
    </header>

    <div v-if="hasPlaceError"
         class="message message--error"
         role="alert"
    >
      <span>追加候補の場所を読み込めませんでした。</span>
      <Button
          :disabled="!canRetryPlaces"
          @click="retryPlaces"
      >
        場所をもう一度読み込む
      </Button>
    </div>

    <template v-if="visits">
      <p v-if="visits.length === 0"
         class="plan-visits__empty"
      >
        訪問予定はまだありません。
      </p>
      <ul v-else
          class="plan-visits__list"
          aria-label="訪問予定"
      >
        <li v-for="visit in visits"
            :key="visit.id"
        >
          <div class="plan-visits__place">
            <strong>{{ visit.place.name }}</strong>
            <span>{{ visit.place.locality }}</span>
          </div>
          <button
              class="plan-visits__remove"
              type="button"
              :aria-label="`${visit.place.name}を訪問予定から削除`"
              :disabled="!canRemoveVisit(visit.id)"
              @click="removeVisit(visit.id)"
          >
            <span aria-hidden="true">×</span>
          </button>
        </li>
      </ul>
    </template>

    <form class="visit-form"
          @submit.prevent="addSelectedVisit"
    >
      <fieldset :disabled="!canAddVisits">
        <label for="visit-place">訪問予定に追加する場所</label>
        <select
            id="visit-place"
            v-model="selectedPlaceId"
            required
            aria-describedby="visit-add-help"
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
        <p id="visit-add-help" class="plan-visits__help">追加・削除は、訪問予定にすぐ反映されます。</p>
        <p v-if="canAddVisits && availablePlaces.length === 0">登録された場所はすべて訪問予定に追加されています。</p>
        <Button
            type="submit"
            :variant="ButtonVariant.Secondary"
            :disabled="!canAddVisit(selectedPlace?.id)"
        >
          訪問予定に追加
        </Button>
      </fieldset>
    </form>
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
.plan-visits__help { color: var(--ink-soft); }

.plan-visits__help {
  font-size: 0.85rem;
  margin: 0;
}

.visit-form { margin: 24px 0; }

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
