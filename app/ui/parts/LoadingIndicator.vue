<script setup lang="ts">
/**
 * Epic Spinners の IntersectingCirclesSpinner（MIT License）の HTML/CSS を
 * Michi の Loading feedback に適応した表示専用 Component。
 *
 * Pending の判定や Execution は扱わない。role="status" と label は呼び出し側の責務。
 * Source: https://github.com/epicmaxco/epic-spinners
 * License: licenses/epic-spinners-MIT.txt
 */
withDefaults(defineProps<{
  size?: number
  animationDuration?: number
}>(), {
  size:              70,
  animationDuration: 1200,
})
</script>

<template>
  <span class="loading-indicator"
        aria-hidden="true"
        :style="{
      '--indicator-size': `${size}px`,
      '--indicator-duration': `${animationDuration}ms`,
    }"
  >
    <span class="loading-indicator__circles">
      <span v-for="index in 7"
            :key="index"
            class="loading-indicator__circle"
      />
    </span>
  </span>
</template>

<style scoped>
.loading-indicator,
.loading-indicator * {
  box-sizing: border-box;
}

.loading-indicator {
  align-items: center;
  color: var(--loading-indicator-color, #ef659d);
  display: inline-flex;
  filter: var(--loading-indicator-shadow, none);
  flex-shrink: 0;
  height: var(--indicator-size);
  justify-content: center;
  vertical-align: middle;
  width: var(--indicator-size);
}

.loading-indicator__circles {
  /* 進行中は端末の motion 設定にかかわらず、公式デモの速度で回転する。 */
  animation: intersecting-circles-spin var(--indicator-duration) linear infinite;
  display: block;
  height: 50%;
  position: relative;
  transform-origin: center;
  width: 50%;
}

.loading-indicator__circle {
  border: 3px solid currentColor;
  border-radius: 50%;
  display: block;
  height: 100%;
  left: 0;
  position: absolute;
  top: 0;
  width: 100%;
}

.loading-indicator__circle:nth-child(2) { left: -36%; top: 20%; }

.loading-indicator__circle:nth-child(3) { left: -36%; top: -20%; }

.loading-indicator__circle:nth-child(4) { top: -36%; }

.loading-indicator__circle:nth-child(5) { left: 36%; top: -20%; }

.loading-indicator__circle:nth-child(6) { left: 36%; top: 20%; }

.loading-indicator__circle:nth-child(7) { top: 36%; }

@keyframes intersecting-circles-spin {
  to { transform: rotate(360deg); }
}

</style>
