<script setup lang="ts">
import { AppButtonVariant } from '~/ui/components/AppButtonVariant'

withDefaults(defineProps<{
  busy?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
  variant?: AppButtonVariant
}>(), {
  busy: false,
  disabled: false,
  type: 'button',
  variant: AppButtonVariant.Primary,
})
</script>

<template>
  <button
    class="app-button"
    :class="`app-button--${variant}`"
    :disabled="disabled || busy"
    :type="type"
  >
    <span v-if="busy" class="button-spinner" aria-hidden="true" />
    <slot />
  </button>
</template>
