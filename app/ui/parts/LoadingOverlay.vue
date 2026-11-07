<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

import LoadingIndicator from '~/ui/parts/LoadingIndicator.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'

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
    label:      LoadingLabel.Default,
})

/**
 * interactionReleased は DOM の操作解除だけを通知する。
 * Full-screen は native close と従来の Focus 復帰後に true となり、移動先は caller が決める。
 */
defineSlots<{
    default?: (props: {
        readonly interactionReleased: boolean
        readonly ownsReleasedModalFocus: () => boolean
    }) => unknown
}>()

const labelId = useId()
const dialog = ref<HTMLDialogElement>()
const localStatus = ref<HTMLElement>()
// closeイベントは別タスクで届く。再openしても先の通知で最新のModalを解放しない。
const unreleasedModalCount = ref(0)
const interactionReleased = computed(() => (
    !props.active
    && unreleasedModalCount.value === 0
    && !dialog.value?.open
))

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
      unreleasedModalCount.value++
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

/**
 * native close後にも残り得る、このOverlay自身のDialogへのFocusを現在のDOMから判定する。
 * 通知時のsnapshotを保持せず、callerが継続を決める時点の別Controlへの移動を尊重する。
 */
function ownsReleasedModalFocus(): boolean {

  const ownedDialog = dialog.value
  return interactionReleased.value
      && ownedDialog !== undefined
      && document.activeElement === ownedDialog
}

defineExpose({ interactionReleased, ownsReleasedModalFocus })

function onDialogClose(): void {
  if (mounted && unreleasedModalCount.value > 0) {
    unreleasedModalCount.value--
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
  mounted = false
  // Page の破棄は operation の cancel ではない。dialog の UI lifecycle だけを終了する。
  dialog.value?.close()
})
</script>

<template>
  <div class="loading-overlay" :aria-busy="active">
    <div class="loading-overlay__content" :inert="active">
      <slot
          :interactionReleased="interactionReleased"
          :ownsReleasedModalFocus="ownsReleasedModalFocus"
      />
    </div>

    <div v-if="active && !fullScreen"
         ref="localStatus"
         class="loading-overlay__local"
         role="status"
         aria-live="polite"
         tabindex="-1"
    >
      <div class="loading-overlay__status">
        <LoadingIndicator :size="110"/>
        <span class="loading-overlay__label">{{ label }}</span>
      </div>
    </div>

    <dialog
        ref="dialog"
        class="loading-overlay__dialog"
        :aria-labelledby="labelId"
        aria-modal="true"
        tabindex="-1"
        @close="onDialogClose"
        @cancel.prevent
        @keydown.tab.prevent
    >
      <div class="loading-overlay__status" role="status" aria-live="polite">
        <LoadingIndicator :size="110"/>
        <span :id="labelId" class="loading-overlay__label">{{ label }}</span>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.loading-overlay {
  /* 短い slot でも status の高さを確保し、対象外の UI へのはみ出しを防ぐ。 */
  display: grid;
  position: relative;
}

.loading-overlay__content,
.loading-overlay__local {
  grid-area: 1 / 1;
  min-width: 0;
}

/* 明るい背景でも読める単色ベールに、桜色の円と白い文字を重ねる。 */
.loading-overlay__local,
.loading-overlay__dialog {
  color: #fff;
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
  border-radius: inherit;
  overscroll-behavior: contain;
  padding: 16px;
  touch-action: none;
  z-index: 1;
}

/* Grid の高さを保ちながら、外側の padding を含む対象全体へベールを広げる。 */
.loading-overlay__local::before {
  border-radius: inherit;
  content: '';
  inset: 0;
  position: absolute;
  z-index: -1;
}

.loading-overlay__local::before,
.loading-overlay__dialog::backdrop {
  background: rgba(28, 29, 28, 0.62);
}

.loading-overlay__local > .loading-overlay__status {
  /* 領域の中央を基本とし、長い内容では現在の viewport 内に留める。 */
  position: sticky;
  top: 16px;
  bottom: 16px;
}

.loading-overlay__dialog {
  background: transparent;
  border: 0;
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

.loading-overlay__status {
  font-weight: 600;
  line-height: 1.6;
  max-width: 100%;
  overflow-wrap: anywhere;
  padding: 8px 0;
  text-align: center;
}

/* Spinner は viewport の中央より少し下へ置き、label を添える。 */
.loading-overlay__dialog .loading-overlay__status {
  padding: 0;
  position: relative;
  top: 32px;
}

.loading-overlay__dialog .loading-overlay__label {
  position: absolute;
  top: calc(100% + 28px);
  width: min(32rem, calc(100vw - 48px));
}

.loading-overlay__dialog :deep(.loading-indicator) {
  max-height: 32dvh;
  max-width: 32dvh;
}

/* 高さ不足時は label も配置計算へ含め、通常時の下方向の余白を縮める。 */
@media (max-height: 400px) {
  .loading-overlay__dialog {
    padding: min(24px, 4dvh);
  }

  .loading-overlay__dialog .loading-overlay__status {
    gap: min(16px, 4dvh);
    top: 0;
  }

  .loading-overlay__dialog .loading-overlay__label {
    position: static;
    width: min(32rem, 100%);
  }
}

/* CSS による lock は複数 dialog の重複 / unmount にも追従し、元の inline style を変更しない。 */
:global(html:has(.loading-overlay__dialog[open])),
:global(body:has(.loading-overlay__dialog[open])) {
  overflow: hidden;
}

</style>
