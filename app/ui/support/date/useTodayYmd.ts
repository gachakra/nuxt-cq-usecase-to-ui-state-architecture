import { useNuxtApp, useState } from '#imports'

import { DateTimes } from '~/support/DateTime/DateTimes'
import { TokyoYmdFormatter } from '~/ui/support/date/formatters/TokyoYmdFormatter'

/**
 * 東京の現在日を YYYY-MM-DD として取得する。
 *
 * SSR と初回 Hydration では同じ暦日を使用する。
 * SPA 遷移で再び呼び出された場合は、その時点の暦日を取得する。
 */
export function useTodayYmd(): string {

  const tokyoToday = DateTimes.formatYmd(new Date(), TokyoYmdFormatter)

  return import.meta.server || useNuxtApp().isHydrating
      ? useState(
          'ui:today:tokyo',
          () => tokyoToday,
      ).value
      : tokyoToday
}
