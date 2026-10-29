import { computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'

type LoadingLabelKey = Exclude<keyof typeof LoadingLabel, 'Default'>

type LoadingLabelRules = Partial<
    Record<LoadingLabelKey, readonly Readonly<Ref<boolean>>[]>
>

/**
 * Execution の Pending 状態から Loading 文言を導出する。
 *
 * - 同じ Label に対応する複数条件は OR として評価する。
 * - Label の定義順ではなく、渡された Object のプロパティ順を優先する。
 * - Execution State を変更しない。
 */
export function useLoadingLabel(
    rules: LoadingLabelRules,
): ComputedRef<LoadingLabel> {
  return computed(() => {
    const key = (Object.keys(rules) as LoadingLabelKey[])
        .find(key => rules[key]?.some(pending => pending.value))

    return key === undefined
        ? LoadingLabel.Default
        : LoadingLabel[key]
  })
}
