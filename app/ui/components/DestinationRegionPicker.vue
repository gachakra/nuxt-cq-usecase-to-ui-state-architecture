<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { RegionOption } from '~/contexts/TravelPlanner/kernel/Place/presentation/view-models/RegionOption'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'


/* ===== Inputs ===== */

const props = withDefaults(defineProps<{
  id: string
  modelValue: readonly RegionId[]
  disabled?: boolean
}>(), { disabled: false })

const emit = defineEmits<{ 'update:modelValue': [RegionId[]] }>()


/* ===== Selection / Projection ===== */

// 検索・Popup・active option はこの Picker の局所状態。
// 選択された Region ID は Home の URL または Create / Edit の Form が所有する。
const search = ref('')
const isOpen = ref(false)
const activeIndex = ref(-1)
const pickerRoot = ref<HTMLElement>()
const searchInput = ref<HTMLInputElement>()
const selectedList = ref<HTMLElement>()

const candidates = computed(() => RegionOption.matching(search.value)
    .filter(option => !props.modelValue.includes(option.value)))
const activeOptionId = computed(() => {
  if (!isOpen.value || activeIndex.value < 0) {
    return undefined
  }
  const candidate = candidates.value[activeIndex.value]
  return candidate === undefined ? undefined : `${props.id}-option-${candidate.value}`
})
const emptyMessage = computed(() => {
  if (props.modelValue.length === Region.all.length) {
    return 'すべての地域を選択しました。'
  }
  if (candidates.value.length === 0) {
    return '一致する選択可能な地域がありません。'
  }
  return ''
})

// Input / selected IDs の変化後に古い candidate index を使わない。
watch([search, () => props.modelValue], () => {
  activeIndex.value = -1
})
watch(() => props.disabled, (disabled) => {
  if (disabled) {
    closePopup()
  }
})


/* ===== Popup / Keyboard ===== */

/** 開閉はUI固有。SSRでは初期値falseのまま、Mount後のみ外側操作を購読する。 */
function openPopup(): void {
  if (props.disabled) {
    return
  }
  isOpen.value = true
}

function closePopup(): void {
  isOpen.value = false
  activeIndex.value = -1
}

function handleKeydown(event: KeyboardEvent): void {
  if (props.disabled) {
    return
  }

  // 変換確定中の Enter は IME に委ねる。候補選択にもフォーム送信にも流用しない。
  // keyCode 229 は一部の IME で isComposing が false になる場合への互換ガード。
  if (event.isComposing || event.keyCode === 229) {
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
    // Native Tab navigation を阻害しない。
    closePopup()
    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!isOpen.value) {
      openPopup()
    }
    if (candidates.value.length === 0) {
      activeIndex.value = -1
      return
    }

    const step = event.key === 'ArrowDown' ? 1 : -1
    const count = candidates.value.length
    activeIndex.value = activeIndex.value < 0
        ? (step === 1 ? 0 : count - 1)
        : (activeIndex.value + step + count) % count
    // Option にfocusを移さず、Inputがaria-activedescendantを所有する。
    searchInput.value?.ownerDocument.getElementById(activeOptionId.value ?? '')?.scrollIntoView?.({ block: 'nearest' })
    return
  }

  if (event.key === 'Enter') {
    // Enter は候補が無くても親Formの暗黙送信に利用しない。
    event.preventDefault()
    if (isOpen.value && activeIndex.value >= 0) {
      const candidate = candidates.value[activeIndex.value]
      if (candidate !== undefined) {
        selectRegion(candidate.value)
      }
    }
  }
}

function handleFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget
  if (!(next instanceof Node) || !pickerRoot.value?.contains(next)) {
    closePopup()
  }
}

function handleOutsidePointer(event: PointerEvent): void {
  const target = event.target
  if (target instanceof Node && !pickerRoot.value?.contains(target)) {
    closePopup()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointer)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsidePointer)
})


/* ===== Selection Actions ===== */

function shouldContinueFocus(event: MouseEvent): boolean {
  return import.meta.client
      && isKeyboardClick(event)
      && document.activeElement === event.currentTarget
}

function selectRegion(id: RegionId): void {
  if (props.disabled || props.modelValue.includes(id)) {
    return
  }

  // 先にFocusを戻し、そのfocus handlerでPopupが開いても最後に閉じる。
  // pointerdown.preventでは既にInputにFocusがあるため移動は発生しない。
  if (import.meta.client) {
    searchInput.value?.focus({ preventScroll: true })
  }

  search.value = ''
  closePopup()
  emit('update:modelValue', [...props.modelValue, id])
}

function removeRegion(id: RegionId, event: MouseEvent): void {

  const index = props.modelValue.indexOf(id)
  if (props.disabled || index === -1) {
    return
  }

  if (shouldContinueFocus(event)) {
    // 消える行から、残る隣接ボタンへ DOM 更新の前に移す。最後の1件なら検索欄へ戻る。
    const rows = selectedList.value?.children
    const neighbor = rows?.[index + 1] ?? rows?.[index - 1]
    const target = neighbor?.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? searchInput.value
    target?.focus({ preventScroll: true })
  }

  emit('update:modelValue', props.modelValue.filter(regionId => regionId !== id))
}
</script>

<template>
  <div
      ref="pickerRoot"
      class="region-picker"
      @focusout="handleFocusOut"
  >
    <div class="region-picker__search">
      <label :for="id">行き先の地域を検索</label>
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
      <div v-if="isOpen" class="region-picker__popup">
        <ul
            :id="`${id}-suggestions`"
            class="region-picker__suggestions"
            role="listbox"
            aria-label="選択可能な行き先の地域"
        >
          <li
              v-for="(option, index) in candidates"
              :id="`${id}-option-${option.value}`"
              :key="option.value"
              class="region-picker__option"
              :class="{ 'region-picker__option--active': index === activeIndex }"
              role="option"
              :aria-selected="false"
              @pointerdown.prevent="selectRegion(option.value)"
              @click="selectRegion(option.value)"
              @mousemove="activeIndex = index"
          >
            {{ option.label }}
          </li>
        </ul>
        <p v-if="candidates.length === 0" class="region-picker__empty" role="status">{{ emptyMessage }}</p>
      </div>
    </div>

    <div :id="`${id}-selected-label`" class="region-picker__label">選択した地域</div>
    <ul
        v-if="modelValue.length > 0"
        ref="selectedList"
        class="region-picker__regions"
        :aria-labelledby="`${id}-selected-label`"
        role="list"
    >
      <li v-for="regionId in modelValue" :key="regionId" class="region-picker__choice">
        <span>{{ Region.nameOf(regionId) }}</span>
        <RemoveItemButton
            :label="`${Region.nameOf(regionId)}を行き先から削除`"
            :disabled="disabled"
            @click="removeRegion(regionId, $event)"
        />
      </li>
    </ul>
    <p v-else class="region-picker__status">選択した地域はありません。</p>
  </div>
</template>

<style scoped>
.region-picker {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.region-picker__search {
  display: grid;
  gap: 6px;
  min-width: 0;
  position: relative;
}

.region-picker__search label,
.region-picker__label { font-weight: 600; }

.region-picker input {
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

.region-picker input:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 2px;
}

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

.region-picker__regions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.region-picker__choice {
  align-items: center;
  background: var(--paper-deep);
  border-radius: 24px;
  display: flex;
  gap: 8px;
  padding-left: 12px;
}

.region-picker__status {
  color: var(--ink-soft);
  margin: 0;
}
</style>
