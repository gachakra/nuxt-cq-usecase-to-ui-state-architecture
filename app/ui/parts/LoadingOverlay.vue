<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

/**
 * active は呼び出し側が Execution.isPending 等から導出する。
 * default slot の領域を inert にし、fullScreen では native modal dialog の
 * top layer によってアプリ全体の pointer / keyboard / focus を抑止する。
 * Execution、cancellation、多重実行制御は所有しない。
 */
const props = withDefaults(defineProps<{
  active: boolean
  fullScreen?: boolean
  label?: string
}>(), {
  fullScreen: false,
  label: '読み込んでいます…',
})

const labelId = useId()
const dialog = ref<HTMLDialogElement>()
const localStatus = ref<HTMLElement>()
let previousFocus: HTMLElement | undefined
let shouldRestoreFocus = false
let mounted = false

function synchronizeInteraction(): void {

  if (!mounted) {
    return
  }

  if (props.active && props.fullScreen) {
    if (dialog.value && !dialog.value.open) {
      dialog.value.showModal()
    }
  }
  else {
    dialog.value?.close()
  }

  if (props.active && !props.fullScreen) {
    // Local loading は対象領域だけを止め、他の UI への Tab 移動は許す。
    if (previousFocus && localStatus.value?.parentElement?.contains(previousFocus)) {
      localStatus.value.focus({ preventScroll: true })
    }
  }
  else if (!props.active) {
    if (shouldRestoreFocus && previousFocus?.isConnected) {
      previousFocus.focus({ preventScroll: true })
    }
    previousFocus = undefined
    shouldRestoreFocus = false
  }
}

// DOM の inert / disabled 更新前に元の focus を記録する。
watch(() => props.active, (active) => {
  if (typeof document === 'undefined') {
    return
  }

  if (active && document.activeElement instanceof HTMLElement) {
    previousFocus = document.activeElement
  }
  else if (!active) {
    // Local loading 中に利用者が領域外へ移動した場合、その focus を奪わない。
    shouldRestoreFocus = Boolean(
      dialog.value?.contains(document.activeElement)
      || localStatus.value?.contains(document.activeElement),
    )
  }
}, { flush: 'sync' })

watch(() => [props.active, props.fullScreen], synchronizeInteraction, { flush: 'post' })

onMounted(() => {
  mounted = true
  if (props.active && document.activeElement instanceof HTMLElement) {
    previousFocus = document.activeElement
  }
  synchronizeInteraction()
})

onBeforeUnmount(() => {
  // Page の破棄は operation の cancel ではない。dialog の UI lifecycle だけを終了する。
  dialog.value?.close()
})
</script>

<template>
  <div class="loading-overlay" :aria-busy="active">
    <div class="loading-overlay__content" :inert="active">
      <slot />
    </div>

    <div
      v-if="active && !fullScreen"
      ref="localStatus"
      class="loading-overlay__local"
      role="status"
      aria-live="polite"
      tabindex="-1"
    >
      <span class="loading-overlay__spinner" aria-hidden="true" />
      <span>{{ label }}</span>
    </div>

    <dialog
      ref="dialog"
      class="loading-overlay__dialog"
      :aria-labelledby="labelId"
      aria-modal="true"
      tabindex="-1"
      @cancel.prevent
      @keydown.tab.prevent
    >
      <div class="loading-overlay__status" role="status" aria-live="polite">
        <span class="loading-overlay__spinner" aria-hidden="true" />
        <span :id="labelId">{{ label }}</span>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.loading-overlay {
  position: relative;
}

.loading-overlay__content[inert] {
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}

.loading-overlay__local,
.loading-overlay__status {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 16px;
  justify-content: center;
}

.loading-overlay__local {
  background: rgba(247, 244, 235, 0.92);
  border-radius: inherit;
  inset: 0;
  min-height: 100px;
  overscroll-behavior: contain;
  position: absolute;
  touch-action: none;
  z-index: 1;
}

.loading-overlay__dialog {
  background: transparent;
  border: 0;
  color: var(--ink);
  height: 100dvh;
  inset: 0;
  margin: 0;
  max-height: none;
  max-width: none;
  overscroll-behavior: contain;
  padding: 24px;
  position: fixed;
  touch-action: none;
  width: 100vw;
}

.loading-overlay__dialog[open] {
  display: grid;
  place-items: center;
}

.loading-overlay__dialog::backdrop {
  background: rgba(28, 39, 34, 0.55);
}

.loading-overlay__status {
  background: var(--cream, #f7f4eb);
  border-radius: 16px;
  padding: 32px;
}

.loading-overlay__spinner {
  animation: overlay-spin 0.8s linear infinite;
  border: 3px solid rgba(82, 109, 92, 0.25);
  border-radius: 50%;
  border-top-color: var(--moss, #526d5c);
  height: 32px;
  width: 32px;
}

/* CSS による lock は複数 dialog の重複 / unmount にも追従し、元の inline style を変更しない。 */
:global(html:has(.loading-overlay__dialog[open])),
:global(body:has(.loading-overlay__dialog[open])) {
  overflow: hidden;
}

@keyframes overlay-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .loading-overlay__spinner { animation: none; }
}
</style>
