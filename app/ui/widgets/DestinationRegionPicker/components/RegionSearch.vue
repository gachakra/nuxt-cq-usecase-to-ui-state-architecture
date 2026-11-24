<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { RegionOption } from '~/contexts/TravelPlanner/kernel/Place/presentation/view-models/RegionOption'
import { OptionPointerSelection } from '~/ui/support/interaction/OptionPointerSelection'

import { RegionPickerLayout } from '../RegionPickerLayout'


/* ===== Inputs ===== */

const props = defineProps<{
  id: string
  label: string
  layout: RegionPickerLayout
  excludedRegionIds: readonly RegionId[]
  disabled: boolean
}>()

const emit = defineEmits<{ select: [RegionId] }>()


/* ===== Suggestions ===== */

// 候補を確定するまでの入力は、この Component インスタンス内に閉じる。
const search = ref('')
const isOpen = ref(false)
const activeIndex = ref(-1)
const searchRoot = ref<HTMLElement>()
const searchInput = ref<HTMLInputElement>()
const pointerSelection = new OptionPointerSelection<Element>()

const isInline = computed(() => props.layout === RegionPickerLayout.Inline)
const hasInlineChips = computed(() => isInline.value && props.excludedRegionIds.length > 0)

const inlineListRole = computed(() => {
  if (isInline.value) {
    return hasInlineChips.value ? 'list' : 'presentation'
  }
})

const candidates = computed(() => RegionOption.matching(search.value)
    .filter(option => !props.excludedRegionIds.includes(option.value)))

const emptyMessage = computed(() => props.excludedRegionIds.length === Region.all.length
    ? 'すべての地域を選択しました。'
    : '一致する選択可能な地域がありません。')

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
  pointerSelection.reset()
}

function selectRegion(id: RegionId): void {

  if (props.disabled || !isOpen.value || !candidates.value.some(option => option.value === id)) {
    return
  }

  // Touch で離れた Focus を戻してから閉じる。Focus による再表示が残らないようにする。
  focusInput()
  search.value = ''
  closePopup()
  emit('select', id)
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

function handleOptionPointerDown(event: PointerEvent): void {

  const option = event.currentTarget
  if (!(option instanceof Element) || !pointerSelection.begin(option, event)) {
    return
  }

  // Mouse の主ボタンは Input の Focus を維持する。Touch / Pen のスクロールはブラウザに委ねる。
  if (event.pointerType === 'mouse') {
    event.preventDefault()
  }
}

function handlePointerMove(event: PointerEvent): void {
  pointerSelection.move(event)
}

function closeIfInputLostFocus(): void {
  if (searchInput.value?.ownerDocument.activeElement !== searchInput.value) {
    closePopup()
  }
}

function handleContextMenu(): void {
  if (pointerSelection.cancel()) {
    closeIfInputLostFocus()
  }
}

function handlePointerCancel(event: PointerEvent): void {
  if (pointerSelection.cancel(event.pointerId)) {
    closeIfInputLostFocus()
  }
}

function handlePointerUp(event: PointerEvent): void {

  const pressed = pointerSelection.pressedOption
  const option = event.target instanceof Node && pressed?.contains(event.target) ? pressed : undefined
  if (pointerSelection.release(option, event)) {
    closeIfInputLostFocus()
  }
}

function handleOptionClick(id: RegionId, event: MouseEvent): void {

  const option = event.currentTarget
  if (!(option instanceof Element) || !pointerSelection.acceptClick(option, event)) {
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
  if (event.relatedTarget === null && pointerSelection.isAwaitingClick) {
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
  else if (!pointerSelection.pressedOption?.contains(target)) {
    pointerSelection.reset()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointer)
  document.addEventListener('pointermove', handlePointerMove)
  document.addEventListener('pointercancel', handlePointerCancel)
  document.addEventListener('pointerup', handlePointerUp)
})
onBeforeUnmount(() => {
  pointerSelection.reset()
  document.removeEventListener('pointerdown', handleOutsidePointer)
  document.removeEventListener('pointermove', handlePointerMove)
  document.removeEventListener('pointercancel', handlePointerCancel)
  document.removeEventListener('pointerup', handlePointerUp)
})
</script>

<template>
  <div ref="searchRoot" class="region-picker__search" @focusout="handleFocusOut">
    <label :for="id">{{ label }}</label>
    <div class="region-picker__control" :class="{ 'region-picker__control--composite': isInline }">
      <component
          :is="isInline ? 'ul' : 'div'"
          class="region-picker__entry"
          :role="inlineListRole"
          :aria-label="hasInlineChips ? '選択した地域' : undefined"
      >
        <slot name="selected"/>
        <!-- Input 用の li は折り返しに参加する。選択済み Region の件数には含めない。 -->
        <component
            :is="isInline ? 'li' : 'div'"
            class="region-picker__input"
            :role="isInline ? 'presentation' : undefined"
        >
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
        </component>
      </component>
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
            @contextmenu="handleContextMenu"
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
.region-picker__entry,
.region-picker__input { display: contents; }

.region-picker__control--composite {
  align-items: flex-start;
  background: var(--cream);
  border-radius: 8px;
  box-shadow: inset 0 0 0 1px var(--line);
  display: flex;
  gap: 8px;
  min-width: 0;
  padding: 4px;
}

.region-picker__control--composite .region-picker__entry {
  align-items: center;
  display: flex;
  flex: 1 1 0;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  min-width: 0;
  padding: 0;
}

.region-picker__control--composite input {
  background: transparent;
  border: 0;
  flex: 1 1 8ch;
  min-width: min(100%, 5rem);
  padding: 12px;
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
