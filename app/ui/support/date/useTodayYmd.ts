import { useState } from '#imports'

import { DateTimes } from '~/support/DateTime/DateTimes'
import { TokyoYmdFormatter } from '~/ui/support/formatters/TokyoYmdFormatter'

/**
 * 東京の暦日 YYYY-MM-DD を Nuxt app で共有する。
 *
 * SSR request ごとに初期値が決まり、Nuxt payload を通じて hydration に引き継ぐ。
 * 同じ key の購読者は同じ Ref を参照するが、日付変更時に自動更新はしない。
 * Client の SPA 遷移でも既存値を再利用する。
 * Clock 同期の policy は別の責務として扱い、この Composable からは導入しない。
 */
export function useTodayYmd() {
  return useState<string>(
      'ui:today:tokyo',
      () => DateTimes.formatYmd(new Date(), TokyoYmdFormatter),
  )
}
