<script setup lang="ts">
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

/**
 * 再取得 action を示す共通のアイコンボタン。
 * 対象を表す accessible label、実行可否、処理中表示は呼び出し側が与える。
 * Query / Command や再取得の対象・順序は所有しない。
 */
withDefaults(defineProps<{
    label: string
    disabled?: boolean
    busy?: boolean
}>(), { disabled: false, busy: false })

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <Button
      class="refresh-button"
      :variant="ButtonVariant.Secondary"
      :disabled="disabled || busy"
      :aria-busy="busy"
      :aria-label="label"
      :title="label"
      @click="emit('click')"
  >
    <svg class="refresh-button__icon"
         :class="{ 'refresh-button__icon--busy': busy }"
         viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.8"
         stroke-linecap="round"
         stroke-linejoin="round"
         aria-hidden="true"
         focusable="false"
    >
      <path d="M20 7v5h-5M4 17v-5h5"/>
      <path d="M6.1 6.1A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.9 5.9"/>
    </svg>
  </Button>
</template>

<style scoped>
.refresh-button {
  background: var(--paper);
  border-color: var(--line);
  border-radius: 50%;
  flex-shrink: 0;
  height: 44px;
  padding: 0;
  width: 44px;
}

.refresh-button:hover:not(:disabled) {
  background: var(--paper-deep);
  color: var(--moss-dark);
}

.refresh-button:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 3px;
}

.refresh-button__icon {
  height: 22px;
  width: 22px;
}

.refresh-button__icon--busy { animation: refresh-spin 1s linear infinite; }

@keyframes refresh-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .refresh-button__icon--busy { animation: none; }
}
</style>
