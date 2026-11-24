<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'

import RegionChip from './components/RegionChip.vue'
import RegionSearch from './components/RegionSearch.vue'
import { RegionPickerLayout } from './RegionPickerLayout'

const props = withDefaults(defineProps<{
  id: string
  label?: string
  layout: RegionPickerLayout
  modelValue: readonly RegionId[]
  disabled?: boolean
}>(), {
  label:    '行き先の地域を検索',
  disabled: false,
})

const emit = defineEmits<{ 'update:modelValue': [RegionId[]] }>()

const regionSearch = ref<InstanceType<typeof RegionSearch>>()
const isInline = computed(() => props.layout === RegionPickerLayout.Inline)

// 確定値は caller が所有する。連続した操作も、直前の通知による props の更新を待ってから適用する。
let pendingUpdate: Promise<void> | undefined
let isUnmounted = false

onBeforeUnmount(() => {
  isUnmounted = true
})

function updateSelection(change: () => void): Promise<void> {

  async function apply(): Promise<void> {
    if (!isUnmounted && !props.disabled) {
      change()
      await nextTick()
    }
  }

  const update = pendingUpdate?.then(apply) ?? apply()
  pendingUpdate = update

  return update.finally(() => {
    if (pendingUpdate === update) {
      pendingUpdate = undefined
    }
  })
}

function selectRegion(id: RegionId): Promise<void> {
  return updateSelection(() => {
    if (!props.modelValue.includes(id)) {
      emit('update:modelValue', [...props.modelValue, id])
    }
  })
}

function removeRegion(id: RegionId, event: MouseEvent): Promise<void> {

  // currentTarget は native click handler の終了後に消えるため、待機前に取得する。
  const button = event.currentTarget
  const keyboardRemoval = isKeyboardClick(event) && button instanceof HTMLButtonElement
      && button.ownerDocument.activeElement === button

  return updateSelection(() => {
    if (!props.modelValue.includes(id)) {
      return
    }

    if (keyboardRemoval && button.ownerDocument.activeElement === button) {
      focusAfterRemoval(button)
    }

    emit('update:modelValue', props.modelValue.filter(regionId => regionId !== id))
  })
}

function focusAfterRemoval(button: HTMLButtonElement): void {

  const chip = button.closest('li')
  const next = chip?.nextElementSibling?.querySelector<HTMLButtonElement>('button:not(:disabled)')
  const previous = chip?.previousElementSibling?.querySelector<HTMLButtonElement>('button:not(:disabled)')
  const neighbor = next ?? previous

  // 描画が変わる前に、隣の Chip または入力欄に Focus を移す。
  if (neighbor) {
    neighbor.focus({ preventScroll: true })
  }
  else {
    regionSearch.value?.focusInput()
  }
}
</script>

<template>
  <div class="region-picker">
    <RegionSearch
        :id="id"
        ref="regionSearch"
        :label="label"
        :layout="layout"
        :excluded-region-ids="modelValue"
        :disabled="disabled"
        @select="selectRegion"
    >
      <template v-if="isInline" #selected>
        <RegionChip v-for="regionId in modelValue"
                    :key="regionId"
                    :region-id="regionId"
                    :disabled="disabled"
                    @remove="removeRegion(regionId, $event)"
        />
      </template>
      <template v-if="$slots.action" #action>
        <slot name="action"/>
      </template>
    </RegionSearch>

    <template v-if="!isInline">
      <div :id="`${id}-selected-label`" class="region-picker__label">選択した地域</div>
      <ul
          v-if="modelValue.length > 0"
          class="region-picker__regions"
          :aria-labelledby="`${id}-selected-label`"
          role="list"
      >
        <RegionChip v-for="regionId in modelValue"
                    :key="regionId"
                    :region-id="regionId"
                    :disabled="disabled"
                    @remove="removeRegion(regionId, $event)"
        />
      </ul>
      <p v-else class="region-picker__status">選択した地域はありません。</p>
    </template>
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

.region-picker__status {
  color: var(--ink-soft);
  margin: 0;
}
</style>
