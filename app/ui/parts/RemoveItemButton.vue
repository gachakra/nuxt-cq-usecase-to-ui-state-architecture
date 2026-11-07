<script setup lang="ts">
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

/**
 * 項目の除去を示す共通 UI。label は呼び出し側が対象を識別できる文言で必ず指定する。
 * 操作可否を受け取り click のみ通知し、Form の編集や即時保存・確認・通知は呼び出し側が所有する。
 * native eventをそのまま渡すが、入力手段の判定や削除後のFocus Policyは持たない。
 */
const props = withDefaults(defineProps<{
    label: string
    disabled?: boolean
}>(), { disabled: false })

const emit = defineEmits<{ click: [event: MouseEvent] }>()

function onClick(event: MouseEvent): void {
  if (props.disabled) {
    return
  }
  emit('click', event)
}
</script>

<template>
  <Button
      class="remove-item-button"
      type="button"
      :variant="ButtonVariant.Secondary"
      :disabled="disabled"
      :aria-label="label"
      :title="label"
      @click="onClick"
  >
    <span class="remove-item-button__icon" aria-hidden="true"/>
  </Button>
</template>

<style scoped>
.remove-item-button {
  align-items: center;
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--ink-soft);
  display: inline-flex;
  flex: 0 0 44px;
  height: 44px;
  justify-content: center;
  min-height: 44px;
  min-width: 44px;
  padding: 0;
  width: 44px;
}

.remove-item-button:hover:not(:disabled) {
  background: var(--paper-deep);
  color: var(--moss-dark);
}

.remove-item-button:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 3px;
}

.remove-item-button:disabled {
  cursor: not-allowed;
  opacity: 0.48;
}

.remove-item-button__icon {
  background: currentColor;
  display: block;
  flex: 0 0 20px;
  height: 20px;
  -webkit-mask: url('../assets/icons/x.svg') center / contain no-repeat;
  mask: url('../assets/icons/x.svg') center / contain no-repeat;
  width: 20px;
}
</style>
