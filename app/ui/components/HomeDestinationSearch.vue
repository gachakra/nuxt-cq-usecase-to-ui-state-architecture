<script setup lang="ts">
import { computed, ref } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import RegionSearch from '~/ui/components/RegionSearch.vue'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'

const props = defineProps<{
  regionIds: readonly RegionId[]
  disabled: boolean
  canStartPlan: boolean
}>()

const emit = defineEmits<{
  selectRegion: [RegionId]
  removeRegion: [RegionId]
  startPlan: []
}>()

const regionSearch = ref<InstanceType<typeof RegionSearch>>()

const emptyMessage = computed(() => props.regionIds.length === Region.all.length
    ? 'すべての地域を選択しました。'
    : '一致する選択可能な地域がありません。')

function selectRegion(id: RegionId): void {

  // RegionSearch が選択通知後に Popup を閉じるまでに、Touch で離れた Focus を戻す。
  regionSearch.value?.focusInput()
  emit('selectRegion', id)
}

function removeRegion(id: RegionId, event: MouseEvent): void {

  const button = event.currentTarget
  if (isKeyboardClick(event) && button instanceof HTMLButtonElement && button.ownerDocument.activeElement === button) {
    // 消える Chip から表示順の隣へ移す。最後の1件なら検索 Input に戻す。
    const chip = button.closest('.home-destination__choice')
    const next = chip?.nextElementSibling?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    const previous = chip?.previousElementSibling?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    const neighbor = next ?? previous
    if (neighbor) {
      neighbor.focus({ preventScroll: true })
    }
    else {
      regionSearch.value?.focusInput()
    }
  }

  emit('removeRegion', id)
}
</script>

<template>
  <RegionSearch
      id="home-destination"
      ref="regionSearch"
      label="次の旅はどこへ？"
      :empty-message="emptyMessage"
      :excluded-region-ids="regionIds"
      :disabled="disabled"
      @select="selectRegion"
  >
    <template #selected>
      <span v-for="regionId in regionIds" :key="regionId" class="home-destination__choice">
        <span>{{ Region.nameOf(regionId) }}</span>
        <RemoveItemButton
            :label="`${Region.nameOf(regionId)}を行き先から削除`"
            :disabled="disabled"
            @click="removeRegion(regionId, $event)"
        />
      </span>
    </template>
    <template #action>
      <button id="home-destination-start"
              class="home-destination__start"
              type="button"
              :disabled="!canStartPlan"
              @click="emit('startPlan')"
      >
        計画を始める <span aria-hidden="true">→</span>
      </button>
    </template>
  </RegionSearch>
</template>

<style scoped>
.home-destination__choice {
  align-items: center;
  background: var(--paper-deep);
  border-radius: 24px;
  display: flex;
  gap: 8px;
  max-width: 100%;
  padding-left: 12px;
}

.home-destination__choice > span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.home-destination__start {
  align-items: center;
  background: #171a18;
  background-clip: padding-box;
  border: 3px solid transparent;
  border-radius: 10px;
  color: var(--cream);
  cursor: pointer;
  display: inline-flex;
  flex: 0 0 auto;
  font-size: 0.875rem;
  font-weight: 600;
  gap: 4px;
  justify-content: center;
  min-height: 44px;
  padding: 0 8px;
  white-space: nowrap;
  width: clamp(124px, 48%, 248px);
}

.home-destination__start:disabled {
  background-color: #dddfdb;
  color: #535952;
  cursor: not-allowed;
}

.home-destination__start:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: -2px;
}
</style>
