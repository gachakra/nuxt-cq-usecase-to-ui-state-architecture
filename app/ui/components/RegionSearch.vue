<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { RegionOption } from '~/contexts/TravelPlanner/kernel/Place/presentation/view-models/RegionOption'


/* ===== Inputs ===== */

const props = withDefaults(defineProps<{
  id: string
  label: string
  emptyMessage: string
  excludedRegionIds?: readonly RegionId[]
  disabled?: boolean
}>(), {
  excludedRegionIds: () => [],
  disabled:          false,
})

const emit = defineEmits<{ select: [RegionId] }>()


/* ===== Suggestions ===== */

// 候補を確定するまでの入力は、この Component インスタンス内に閉じる。
const search = ref('')
const isOpen = ref(false)
const activeIndex = ref(-1)
const searchRoot = ref<HTMLElement>()
const searchInput = ref<HTMLInputElement>()

const candidates = computed(() => RegionOption.matching(search.value)
    .filter(option => !props.excludedRegionIds.includes(option.value)))

const activeOption = computed(() => isOpen.value ? candidates.value[activeIndex.value] : undefined)

const activeOptionId = computed(() => activeOption.value === undefined
    ? undefined
    : `${props.id}-option-${activeOption.value.value}`)

watch(candidates, () => {
  activeIndex.value = -1
}, { flush: 'sync' })

watch(() => props.disabled, (disabled) => {
  if (disabled) {
    closePopup()
  }
})


/* ===== Popup / Keyboard ===== */

function focusInput(): void {
  searchInput.value?.focus({ preventScroll: true })
}

defineExpose({ focusInput })

/** SSR や hydration の初期表示では閉じ、利用者の操作で開く。 */
function openPopup(): void {
  if (!props.disabled) {
    isOpen.value = true
  }
}

function closePopup(): void {
  isOpen.value = false
  activeIndex.value = -1
  optionPress = undefined
}

function selectRegion(id: RegionId): void {

  if (props.disabled || !isOpen.value || !candidates.value.some(option => option.value === id)) {
    return
  }

  // 呼び出し側の Focus 復帰によって再度開いても、最後に検索を終了する。
  emit('select', id)
  search.value = ''
  closePopup()
}

function handleKeydown(event: KeyboardEvent): void {

  // IME の変換確定を候補選択に使わない。keyCode 229 は isComposing が false になる実装への互換。
  if (props.disabled || event.isComposing || event.keyCode === 229) {
    return
  }

  if (event.key === 'Escape') {
    if (isOpen.value) {
      event.preventDefault()
      closePopup()
    }
    return
  }
  if (event.key === 'Tab') {
    closePopup()
    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {

    event.preventDefault()
    openPopup()
    if (candidates.value.length === 0) {
      return
    }

    const step = event.key === 'ArrowDown' ? 1 : -1
    const count = candidates.value.length
    activeIndex.value = activeIndex.value < 0
        ? (step === 1 ? 0 : count - 1)
        : (activeIndex.value + step + count) % count

    // Focus は Input に残し、再表示で作られた Option も DOM 更新後に可視範囲へ入れる。
    const optionId = activeOptionId.value
    void nextTick(() => {
      if (optionId !== undefined && activeOptionId.value === optionId) {
        searchInput.value?.ownerDocument.getElementById(optionId)?.scrollIntoView?.({ block: 'nearest' })
      }
    })
    return
  }

  if (event.key === 'Enter') {
    // 自由入力や候補なしの Enter で、親 Form を暗黙送信させない。
    event.preventDefault()
    if (activeOption.value !== undefined) {
      selectRegion(activeOption.value.value)
    }
  }
}


/* ===== Pointer / Focus ===== */

// 押下中に Input が blur する端末でも、同じ候補で Click が完了するまで Popup を保持する。
// 移動量と押下時間は、ブラウザが指の移動や長押しの後にも Click を発火する場合のガード。
const MAX_CLICK_MOVEMENT = 8
const MAX_TAP_DURATION = 500

type OptionPress = {
  pointerId: number
  target: Element
  startX: number
  startY: number
  startedAt: number
  isMouse: boolean
  cancelled: boolean
  released: boolean
}

let optionPress: OptionPress | undefined

function handleOptionPointerDown(event: PointerEvent): void {

  if (!event.isPrimary || event.button !== 0 || !(event.currentTarget instanceof Element)) {
    return
  }

  const isMouse = event.pointerType === 'mouse'
  optionPress = {
    pointerId: event.pointerId,
    target:    event.currentTarget,
    startX:    event.clientX,
    startY:    event.clientY,
    startedAt: event.timeStamp,
    isMouse,
    cancelled: false,
    released:  false,
  }

  // Mouse の主ボタンは Input の Focus を維持する。Touch / Pen のスクロールはブラウザに委ねる。
  if (isMouse) {
    event.preventDefault()
  }
}

function hasMoved(press: OptionPress, event: PointerEvent): boolean {

  const deltaX = event.clientX - press.startX
  const deltaY = event.clientY - press.startY

  return Math.hypot(deltaX, deltaY) > MAX_CLICK_MOVEMENT
}

function handlePointerMove(event: PointerEvent): void {
  if (optionPress?.pointerId === event.pointerId && !optionPress.released && hasMoved(optionPress, event)) {
    optionPress.cancelled = true
  }
}

function cancelOptionPress(): void {

  if (optionPress !== undefined) {
    optionPress.cancelled = true
    closeIfInputLostFocus()
  }
}

function closeIfInputLostFocus(): void {
  if (searchInput.value?.ownerDocument.activeElement !== searchInput.value) {
    closePopup()
  }
}

function handlePointerCancel(event: PointerEvent): void {
  if (optionPress?.pointerId === event.pointerId) {
    cancelOptionPress()
  }
}

function handlePointerUp(event: PointerEvent): void {

  const press = optionPress
  if (press === undefined || press.pointerId !== event.pointerId || event.button !== 0) {
    return
  }

  press.released = true
  if (press.cancelled
      || !(event.target instanceof Node)
      || !press.target.contains(event.target)
      || hasMoved(press, event)
      || (!press.isMouse && event.timeStamp - press.startedAt >= MAX_TAP_DURATION)) {
    cancelOptionPress()
  }
}

function handleOptionClick(id: RegionId, event: MouseEvent): void {

  const press = optionPress
  optionPress = undefined

  // detail が 0 の支援技術による Click には Pointer Event 列がない場合がある。
  if (event.button !== 0
      || press?.cancelled
      || (press !== undefined && press.target !== event.currentTarget)
      || (event.detail > 0 && !press?.released)) {
    closeIfInputLostFocus()
    return
  }

  selectRegion(id)
}

function handleFocusOut(event: FocusEvent): void {

  if (event.target !== searchInput.value) {
    return
  }

  // Touch の選択中は Click まで待つ。Chip や Action へ Focus が移ったときは候補を閉じる。
  if (event.relatedTarget === null && optionPress !== undefined && !optionPress.cancelled) {
    return
  }
  closePopup()
}

function handleOutsidePointer(event: PointerEvent): void {

  const target = event.target
  if (!(target instanceof Node)) {
    return
  }

  if (!searchRoot.value?.contains(target)) {
    closePopup()
  }
  else if (!optionPress?.target.contains(target)) {
    optionPress = undefined
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointer)
  document.addEventListener('pointermove', handlePointerMove)
  document.addEventListener('pointercancel', handlePointerCancel)
  document.addEventListener('pointerup', handlePointerUp)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsidePointer)
  document.removeEventListener('pointermove', handlePointerMove)
  document.removeEventListener('pointercancel', handlePointerCancel)
  document.removeEventListener('pointerup', handlePointerUp)
})
</script>

<template>
  <div ref="searchRoot" class="region-picker__search" @focusout="handleFocusOut">
    <label :for="id">{{ label }}</label>
    <div class="region-picker__control" :class="{ 'region-picker__control--composite': $slots.action }">
      <div class="region-picker__entry">
        <slot name="selected"/>
        <input
            :id="id"
            ref="searchInput"
            v-model="search"
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            :aria-expanded="isOpen"
            :aria-controls="isOpen ? `${id}-suggestions` : undefined"
            :aria-activedescendant="activeOptionId"
            :disabled="disabled"
            autocomplete="off"
            @focus="openPopup"
            @click="openPopup"
            @input="openPopup"
            @keydown="handleKeydown"
        >
      </div>
      <slot name="action"/>
    </div>
    <div v-if="isOpen" class="region-picker__popup">
      <ul
          :id="`${id}-suggestions`"
          class="region-picker__suggestions"
          role="listbox"
          aria-label="旅先の候補"
      >
        <li
            v-for="(option, index) in candidates"
            :id="`${id}-option-${option.value}`"
            :key="option.value"
            class="region-picker__option"
            :class="{ 'region-picker__option--active': index === activeIndex }"
            role="option"
            :aria-selected="false"
            @pointerdown="handleOptionPointerDown"
            @click="handleOptionClick(option.value, $event)"
            @contextmenu="cancelOptionPress"
            @mousemove="activeIndex = index"
        >
          {{ option.label }}
        </li>
      </ul>
      <p v-if="candidates.length === 0" class="region-picker__empty" role="status">{{ emptyMessage }}</p>
    </div>
  </div>
</template>

<style scoped>
.region-picker__search {
  display: grid;
  gap: 6px;
  min-width: 0;
  position: relative;
}

.region-picker__search label { font-weight: 600; }

.region-picker__search input {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--ink);
  font: inherit;
  min-height: 44px;
  min-width: 0;
  padding: 8px 12px;
  width: 100%;
}

.region-picker__search input:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 2px;
}

.region-picker__control,
.region-picker__entry { display: contents; }

.region-picker__control--composite {
  align-items: flex-start;
  background: var(--cream);
  border-radius: 8px;
  box-shadow: inset 0 0 0 1px var(--line);
  display: flex;
  gap: 4px;
  min-width: 0;
  padding: 0 4px;
}

.region-picker__control--composite .region-picker__entry {
  align-items: center;
  display: flex;
  flex: 1 1 0;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}

.region-picker__control--composite input {
  background: transparent;
  border: 0;
  flex: 1 1 8ch;
  min-width: min(100%, 5rem);
  padding: 8px;
  width: auto;
}

.region-picker__control--composite input:focus-visible { outline-offset: -2px; }

.region-picker__popup {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 8px 24px #0002;
  left: 0;
  max-height: min(320px, 50vh);
  overflow-y: auto;
  overscroll-behavior: contain;
  position: absolute;
  right: 0;
  top: 100%;
  z-index: 30;
}

.region-picker__suggestions {
  list-style: none;
  margin: 0;
  padding: 4px;
}

.region-picker__option {
  border-radius: 6px;
  cursor: pointer;
  min-height: 44px;
  padding: 10px 12px;
}

.region-picker__option:hover,
.region-picker__option--active {
  background: var(--paper-deep);
}

.region-picker__empty {
  color: var(--ink-soft);
  margin: 0;
  padding: 12px;
}
</style>
