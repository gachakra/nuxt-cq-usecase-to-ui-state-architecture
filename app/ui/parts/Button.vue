<script setup lang="ts">
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

/**
 * Native button の click / submit / slot を保つ共通 UI。
 * busy は呼び出し側が導出し、表示中の操作を disabled で抑止する。
 * Execution や多重実行 policy は所有しない。
 */
withDefaults(defineProps<{
    busy?: boolean
    disabled?: boolean
    type?: 'button' | 'submit'
    variant?: ButtonVariant
}>(), {
    busy:     false,
    disabled: false,
    type:     'button',
    variant:  ButtonVariant.Primary,
})
</script>

<template>
  <button
      class="ui-button"
      :class="`ui-button--${variant}`"
      :disabled="disabled || busy"
      :type="type"
  >
    <span v-if="busy"
          class="button-spinner"
          aria-hidden="true"
    />
    <slot/>
  </button>
</template>
