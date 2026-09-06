<script setup lang="ts">
withDefaults(defineProps<{
  busy?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
  variant?: 'primary' | 'secondary'
}>(), {
  busy: false,
  disabled: false,
  type: 'button',
  variant: 'primary',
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

