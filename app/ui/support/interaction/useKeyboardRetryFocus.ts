import { nextTick, onBeforeUnmount, shallowRef, watch } from 'vue'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'

interface RetryInteractionRelease {

  readonly interactionReleased: boolean

  readonly ownsReleasedModalFocus: () => boolean
}

interface RetryFocusIntent {

  readonly trigger: HTMLElement

  readonly continueFocus: () => void
}

/**
 * Pendingで消える局所RetryのKeyboard Focusを、操作解除とDOM更新の後に継続する。
 * 呼び出し側が既存の操作可否、再取得、成否に対応する移動先を所有する。
 * このUI補助は取得状態を保持せず、最新のRetryに対応する一度限りのFocus意図だけを保持する。
 */
export function useKeyboardRetryFocus(getRelease: () => RetryInteractionRelease | undefined) {

  let latestAttempt: object | undefined
  const completedIntent = shallowRef<RetryFocusIntent>()

  watch([completedIntent, () => getRelease()?.interactionReleased], async ([intent, released]) => {

    if (!intent || !released) {
      return
    }

    await nextTick()
    const release = getRelease()
    if (completedIntent.value !== intent || !release?.interactionReleased) {
      return
    }

    completedIntent.value = undefined
    // 元のControlが消えた場合や自Overlayの閉じたDialogに残る場合だけ、Focusを補う。
    // 別のControlへ移っていた場合は、その利用者の操作を優先する。
    if (document.activeElement === intent.trigger
        || document.activeElement === document.body
        || release.ownsReleasedModalFocus()) {
      intent.continueFocus()
    }
  }, { flush: 'post' })

  onBeforeUnmount(() => {
    latestAttempt = undefined
    completedIntent.value = undefined
  })

  return async function retryWithFocus(
      event: MouseEvent,
      retry: () => Promise<void>,
      continueFocus: () => void,
  ): Promise<void> {

    const trigger = event.currentTarget
    const attempt = {}
    latestAttempt = attempt
    completedIntent.value = undefined
    const keyboard = import.meta.client
        && isKeyboardClick(event)
        && trigger instanceof HTMLElement
        && document.activeElement === trigger

    await retry()
    if (keyboard && latestAttempt === attempt) {
      completedIntent.value = { trigger, continueFocus }
    }
  }
}
