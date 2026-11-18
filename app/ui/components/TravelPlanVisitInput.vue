<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { TravelPlanVisitInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitInput'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'


/* ===== Inputs ===== */

/**
 * Create / Edit の未保存 Visit 入力。取得と保存は Page が所有し、この Component は通信しない。
 * 選択変更は親 Form へ返し、基本情報と同じ保存操作で確定する。
 * 取得失敗からの Retry は Page が所有し、この入力 Component は通信操作を公開しない。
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


/* ===== Selection / Projection ===== */

const selectedPlaceId = ref('')

const availablePlaces = computed(() => props.places
    .filter(place => !props.modelValue.some(visit => visit.placeId === place.id)))

const selectedPlace = computed(() => availablePlaces.value
    .find(place => place.id === selectedPlaceId.value))

const visitPlaces = computed(() => props.modelValue
    .map(visit => ({ id: visit.placeId, name: props.places.find(place => place.id === visit.placeId)?.name })))


/* ===== Focus Continuation ===== */

const visitInput = ref<HTMLElement>()
const visitList = ref<HTMLElement>()
const visitSelect = ref<HTMLSelectElement>()
const visitHeading = ref<HTMLElement>()
let removalFocusIntent: { readonly trigger: HTMLElement } | undefined


/**
 * 親の局所Retry成功や行削除後に、追加操作を継続できる先へFocusを移す。
 * 実候補が無い場合は見出しに戻し、Form値や通信には関与しない。
 */
function focusForAdding(options?: FocusOptions): void {

  if (!props.canEdit
      || !visitInput.value?.isConnected
      || visitInput.value.closest('[inert]')) {
    return
  }

  // Addは未選択ならdisabled。実候補を選べるSelect、候補0件なら見出しへ戻す。
  const select = visitSelect.value
  if (availablePlaces.value.length > 0
      && select
      && !select.disabled
      && !select.closest('fieldset[disabled]')) {
    select.focus(options)
  }
  else {
    visitHeading.value?.focus(options)
  }
}

defineExpose({ focusForAdding })


/* ===== Actions ===== */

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

/**
 * Formの更新だけを通知し、保存や通信を追加しない。
 * DOM更新後の操作先は、削除前のPlace順と実際に残ったenabled controlから選ぶ。
 */
async function removeVisit(placeId: PlaceId, event: MouseEvent): Promise<void> {

  if (!canRemoveVisit(placeId)) {
    return
  }

  const trigger = event.currentTarget
  removalFocusIntent = undefined
  const keyboard = import.meta.client
      && isKeyboardClick(event)
      && trigger instanceof HTMLElement
      && document.activeElement === trigger
  const ids = props.modelValue.map(visit => visit.placeId)
  const index = ids.indexOf(placeId)
  const choices = [...ids.slice(index + 1), ...ids.slice(0, index).reverse()]
  emit('update:modelValue', props.modelValue.filter(visit => visit.placeId !== placeId))
  if (!keyboard) {
    return
  }

  const intent = { trigger }
  removalFocusIntent = intent
  await nextTick()
  if (removalFocusIntent !== intent) {
    return
  }
  removalFocusIntent = undefined

  // 親が編集不可にした場合や離脱・別操作の後に、古いForm操作のFocusを再生しない。
  if (!props.canEdit
      || !visitInput.value?.isConnected
      || visitInput.value.closest('[inert]')
      || (document.activeElement !== trigger && document.activeElement !== document.body)) {
    return
  }
  if (props.modelValue.some(visit => visit.placeId === placeId)) {
    return
  }

  for (const id of choices) {
    const rowIndex = visitPlaces.value.findIndex(place => place.id === id)
    const button = visitList.value?.children[rowIndex]
        ?.querySelector<HTMLButtonElement>('.remove-item-button:not(:disabled)')
    if (button && canRemoveVisit(id)) {
      button.focus({ preventScroll: true })
      return
    }
  }

  focusForAdding({ preventScroll: true })
}

</script>

<template>
  <section
      ref="visitInput"
      class="visit-input"
      aria-labelledby="visit-input-title"
  >
    <h2 id="visit-input-title" ref="visitHeading" tabindex="-1">訪問予定の場所</h2>
    <p id="visit-input-help">場所の追加・削除は、プランと一緒に保存されます。</p>
    <p v-if="visitPlaces.length === 0">訪問予定はまだありません。</p>
    <ul v-else
        ref="visitList"
        aria-label="訪問予定"
    >
      <li v-for="place in visitPlaces"
          :key="place.id"
      >
        <span>{{ place.name ?? '取得できない場所' }}</span>
        <RemoveItemButton
            :label="`${place.name ?? '取得できない場所'}を訪問予定から削除`"
            :disabled="!canRemoveVisit(place.id)"
            @click="removeVisit(place.id, $event)"
        />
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
          ref="visitSelect"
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
          {{ place.name }}（{{ Region.nameOf(place.regionId) }}・{{ place.locality }}）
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

.visit-input li > span {
  color: var(--ink);
  font-weight: 600;
  min-width: 0;
  overflow-wrap: anywhere;
}

.visit-input h2:focus-visible,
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
