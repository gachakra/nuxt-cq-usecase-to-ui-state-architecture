<script setup lang="ts">
import { computed } from 'vue'

import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'

const props = defineProps<{
  regionId: RegionId
  disabled: boolean
}>()

const emit = defineEmits<{ remove: [MouseEvent] }>()

const regionName = computed(() => Region.nameOf(props.regionId))
</script>

<template>
  <li class="region-picker__choice">
    <span>{{ regionName }}</span>
    <RemoveItemButton
        :label="`${regionName}を行き先から削除`"
        :disabled="disabled"
        @click="emit('remove', $event)"
    />
  </li>
</template>

<style scoped>
.region-picker__choice {
  align-items: center;
  background: var(--paper-deep);
  border-radius: 24px;
  display: flex;
  gap: 8px;
  max-width: 100%;
  padding-left: 12px;
}

.region-picker__choice > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
