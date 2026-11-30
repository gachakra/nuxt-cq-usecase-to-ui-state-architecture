<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

import LoadingIndicator from '~/ui/parts/LoadingIndicator.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'

/**
 * active は呼び出し側が Execution.isPending 等から導出する。
 * default slot の領域を inert にする。below-header は Layout の Header 高さに
 * 追従する non-modal 表示、full-screen は native modal dialog による全体の操作抑止。
 * Execution、cancellation、多重実行制御は所有しない。
 */
const props = withDefaults(defineProps<{
  active: boolean
  coverage?: 'local' | 'below-header' | 'full-screen'
  label?: string
}>(), {
  coverage: 'local',
  label:    LoadingLabel.Default,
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
const nonModalStatus = ref<HTMLElement>()
const isModal = computed(() => props.coverage === 'full-screen')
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

  if (props.active && isModal.value) {
    if (dialog.value && !dialog.value.open) {
      dialog.value.showModal()
      unreleasedModalCount.value++
    }
  }
  else {
    dialog.value?.close()
  }

  if (props.active && !isModal.value
      && previousFocus && nonModalStatus.value?.parentElement?.contains(previousFocus)) {
    // 領域内の起点から一時的に退避する。Header や Toast への移動は利用者が続けられる。
    nonModalStatus.value.focus({ preventScroll: true })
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
    // Non-modal loading 中に領域外へ移動していれば、その focus を奪わない。
    shouldRestoreFocus = Boolean(
        dialog.value?.contains(document.activeElement)
        || nonModalStatus.value?.contains(document.activeElement),
    )
  }
}, { flush: 'sync' })

watch([() => props.active, isModal], synchronizeInteraction, { flush: 'post' })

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
  <div class="loading-overlay">
    <div class="loading-overlay__content" :inert="active" :aria-busy="active">
      <slot
          :interactionReleased="interactionReleased"
          :ownsReleasedModalFocus="ownsReleasedModalFocus"
      />
    </div>

    <div v-if="active && !isModal"
         ref="nonModalStatus"
         :class="coverage === 'below-header' ? 'loading-overlay__below-header' : 'loading-overlay__local'"
         role="status"
         aria-live="polite"
         tabindex="-1"
    >
      <div class="loading-overlay__status">
        <LoadingIndicator :size="coverage === 'local' ? 70 : 110"/>
        <span class="loading-overlay__label">{{ label }}</span>
      </div>
    </div>

    <!-- 連続 Escape では cancel を取り消せない場合があるため、ブラウザによる閉じる操作も無効にする。 -->
    <dialog
        ref="dialog"
        class="loading-overlay__dialog"
        :aria-labelledby="labelId"
        aria-modal="true"
        closedby="none"
        tabindex="-1"
        @close="onDialogClose"
        @cancel.prevent
        @keydown.tab.prevent
        @keydown.esc.prevent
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

/* 全体の Loading は濃いベールに、桜色の円と白い文字を重ねる。 */
.loading-overlay__below-header,
.loading-overlay__dialog {
  color: #fff;
}

.loading-overlay__content[inert] {
  isolation: isolate;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}

.loading-overlay__local,
.loading-overlay__below-header,
.loading-overlay__status {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 16px;
  justify-content: center;
}

.loading-overlay__local {
  border-radius: inherit;
  min-block-size: 12rem;
  padding: 12px;
  z-index: 1;
}

/* Grid の高さを保ちながら、外側の padding を含む対象全体へベールを広げる。 */
.loading-overlay__local::before {
  background: rgba(28, 29, 28, 0.36);
  border-radius: inherit;
  content: '';
  inset: 0;
  position: absolute;
  z-index: -1;
}

.loading-overlay__below-header,
.loading-overlay__dialog::backdrop {
  background: rgba(28, 29, 28, 0.62);
}

.loading-overlay__local > .loading-overlay__status {
  /* スクロール可能な局所 Loading では長い一覧の途中にも状態表示を留める。 */
  --loading-indicator-color: #681938;
  bottom: 12px;
  color: var(--ink);
  gap: 12px;
  /* カードの画像・文字が背後に残る場合も、背景 Box を追加せず輪郭を補う。 */
  text-shadow: 0 0 2px rgba(251, 249, 243, 0.85);
  padding: 8px 12px;
  position: sticky;
  top: calc(var(--app-header-height, 0px) + 12px);
}

.loading-overlay__local :deep(.loading-indicator) {
  filter: drop-shadow(0 0 1px rgba(251, 249, 243, 0.85));
}

.loading-overlay__below-header {
  --loading-available-height: max(0px, calc(100dvh - var(--app-header-height, 0px)));
  /* Sticky Header の実測高は Layout が所有する。本文の幅やスクロール位置とは独立させる。 */
  inset: var(--app-header-height, 0px) 0 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: min(16px, calc(var(--loading-available-height) * 0.06));
  position: fixed;
  touch-action: none;
  z-index: 20;
}

.loading-overlay__below-header > .loading-overlay__status {
  gap: min(16px, calc(var(--loading-available-height) * 0.08));
  margin-block: auto;
  padding: 0;
}

.loading-overlay__below-header :deep(.loading-indicator) {
  max-height: calc(var(--loading-available-height) * 0.45);
  max-width: calc(var(--loading-available-height) * 0.45);
}

@media (max-height: 240px) {
  .loading-overlay__below-header > .loading-overlay__status { flex-direction: row; }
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

/* Document だけを lock し、Sticky Header の scroll container を body に変えない。 */
:global(html:has(.loading-overlay__dialog[open])),
:global(html:has(.loading-overlay__below-header)) {
  overflow: hidden;
}

</style>
