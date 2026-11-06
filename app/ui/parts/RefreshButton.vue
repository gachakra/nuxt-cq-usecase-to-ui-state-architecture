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
    <span class="refresh-button__icon"
          :class="{ 'refresh-button__icon--busy': busy }"
          aria-hidden="true"
    />
  </Button>
</template>

<style scoped>
.refresh-button {
  align-items: center;
  background: var(--cream);
  border-color: var(--line);
  border-radius: 50%;
  display: inline-flex;
  flex: 0 0 44px;
  height: 44px;
  justify-content: center;
  min-height: 44px;
  min-width: 44px;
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
  /* 外部 SVG の輪郭を使い、親ボタンの文字色を hover / disabled と共に反映する。 */
  background: currentColor;
  display: block;
  flex: 0 0 22px;
  height: 22px;
  -webkit-mask: url('../assets/icons/refresh-cw.svg') center / contain no-repeat;
  mask: url('../assets/icons/refresh-cw.svg') center / contain no-repeat;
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
