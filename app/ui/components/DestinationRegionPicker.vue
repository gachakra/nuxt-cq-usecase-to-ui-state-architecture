<script setup lang="ts">
import { computed, ref } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import RegionSearch from '~/ui/components/RegionSearch.vue'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'

const props = withDefaults(defineProps<{
  id: string
  modelValue: readonly RegionId[]
  disabled?: boolean
}>(), { disabled: false })

const emit = defineEmits<{ 'update:modelValue': [RegionId[]] }>()

const regionSearch = ref<InstanceType<typeof RegionSearch>>()
const selectedList = ref<HTMLElement>()

const emptyMessage = computed(() => props.modelValue.length === Region.all.length
    ? 'すべての地域を選択しました。'
    : '一致する選択可能な地域がありません。')

function selectRegion(id: RegionId): void {

  if (props.disabled || props.modelValue.includes(id)) {
    return
  }

  // Touch で失われた Focus を候補検索の終了前に戻し、続けて地域を追加できるようにする。
  regionSearch.value?.focusInput()
  emit('update:modelValue', [...props.modelValue, id])
}

function removeRegion(id: RegionId, event: MouseEvent): void {

  const index = props.modelValue.indexOf(id)
  if (props.disabled || index === -1) {
    return
  }

  if (isKeyboardClick(event) && document.activeElement === event.currentTarget) {
    // 消える行から、残る隣接ボタンへ DOM 更新の前に移す。最後の1件なら検索欄へ戻る。
    const rows = selectedList.value?.children
    const neighbor = rows?.[index + 1] ?? rows?.[index - 1]
    const target = neighbor?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    if (target) {
      target.focus({ preventScroll: true })
    }
    else {
      regionSearch.value?.focusInput()
    }
  }

  emit('update:modelValue', props.modelValue.filter(regionId => regionId !== id))
}
</script>

<template>
  <div class="region-picker">
    <RegionSearch
        :id="id"
        ref="regionSearch"
        label="行き先の地域を検索"
        :empty-message="emptyMessage"
        :excluded-region-ids="modelValue"
        :disabled="disabled"
        @select="selectRegion"
    />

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

.region-picker__label { font-weight: 600; }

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
