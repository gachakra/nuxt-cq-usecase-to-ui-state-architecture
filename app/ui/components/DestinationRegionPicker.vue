<script setup lang="ts">
import { computed, ref } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { RegionOption } from '~/contexts/TravelPlanner/kernel/Place/presentation/view-models/RegionOption'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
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

// 検索文字は局所入力。選択値は Page の Form / Route が所有する。
const search = ref('')
const searchInput = ref<HTMLInputElement>()
const selectedList = ref<HTMLElement>()

const candidates = computed(() => RegionOption.matching(search.value)
    .filter(option => !props.modelValue.includes(option.value)))
const emptyMessage = computed(() => {
  if (props.modelValue.length === Region.all.length) {
    return 'すべての地域を選択しました。'
  }
  if (candidates.value.length === 0) {
    return '一致する選択可能な地域がありません。'
  }
  return ''
})


/* ===== Actions ===== */

function preventImplicitSubmit(event: KeyboardEvent): void {
  // IME の確定キーはブラウザに委ね、通常の Enter だけが親 Form を送信しないようにする。
  if (!event.isComposing && event.keyCode !== 229) {
    event.preventDefault()
  }
}

function shouldContinueFocus(event: MouseEvent): boolean {
  return import.meta.client
      && isKeyboardClick(event)
      && document.activeElement === event.currentTarget
}

function selectRegion(id: RegionId, event: MouseEvent): void {

  if (props.disabled || props.modelValue.includes(id)) {
    return
  }

  if (shouldContinueFocus(event)) {
    searchInput.value?.focus({ preventScroll: true })
  }

  search.value = ''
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
  <div class="region-picker">
    <div class="region-picker__search">
      <label :for="id">行き先の地域を検索</label>
      <input
          :id="id"
          ref="searchInput"
          v-model="search"
          type="search"
          :disabled="disabled"
          autocomplete="off"
          @keydown.enter="preventImplicitSubmit"
      >
    </div>

    <div :id="`${id}-candidate-label`" class="region-picker__label">候補</div>
    <ul v-if="candidates.length > 0" class="region-picker__regions"
        :aria-labelledby="`${id}-candidate-label`" role="list">
      <li v-for="option in candidates" :key="option.value">
        <Button
            :variant="ButtonVariant.Secondary"
            :disabled="disabled"
            @click="selectRegion(option.value, $event)"
        >
          {{ option.label }}
        </Button>
      </li>
    </ul>
    <div role="status">
      <p v-if="emptyMessage" class="region-picker__status">{{ emptyMessage }}</p>
    </div>

    <div :id="`${id}-selected-label`" class="region-picker__label">選択した地域</div>
    <ul v-if="modelValue.length > 0" ref="selectedList" class="region-picker__regions"
        :aria-labelledby="`${id}-selected-label`" role="list">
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
}

.region-picker__search {
  display: grid;
  gap: 6px;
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
  padding: 8px 12px;
  width: 100%;
}

.region-picker input:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 2px;
}

.region-picker__regions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.region-picker__regions .ui-button { min-height: 44px; }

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
