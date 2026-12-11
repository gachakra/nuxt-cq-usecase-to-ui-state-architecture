import { useNuxtApp, useState } from '#imports'
import { onBeforeUnmount, onMounted, readonly, ref } from 'vue'
import type { Ref } from 'vue'

import { DateTimes } from '~/support/DateTime/DateTimes'
import { TokyoYmdFormatter } from '~/ui/support/date/formatters/TokyoYmdFormatter'

/**
 * 表示中の Page に対して、東京の現在日を YYYY-MM-DD で提供する。
 *
 * SSR と初回 Hydration は Nuxt payload の同じ暦日を使用する。Mount 後は
 * Page-local ref を更新し、初回描画用の値は書き換えない。通信は発生しない。
 */
export function useTodayYmd(): Readonly<Ref<string>> {

  const initialToday = import.meta.server || useNuxtApp().isHydrating
      ? useState('ui:today:tokyo', () => DateTimes.formatYmd(new Date(), TokyoYmdFormatter)).value
      : DateTimes.formatYmd(new Date(), TokyoYmdFormatter)
  const today = ref(initialToday)

  if (import.meta.client) {
    let timer: number | undefined

    function updateToday(): void {

      window.clearTimeout(timer)
      const now = new Date()
      today.value = DateTimes.formatYmd(now, TokyoYmdFormatter)

      // 分の境界に合わせ、滞在中も東京の午前0時に暦日を再評価する。
      const millisecondsPerMinute = 60_000
      timer = window.setTimeout(updateToday, millisecondsPerMinute - now.getTime() % millisecondsPerMinute)
    }

    onMounted(() => {
      updateToday()
      // バックグラウンドでタイマーが遅延した場合も、表示に戻った時点で追いつく。
      document.addEventListener('visibilitychange', updateToday)
      window.addEventListener('pageshow', updateToday)
    })
    onBeforeUnmount(() => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', updateToday)
      window.removeEventListener('pageshow', updateToday)
    })
  }

  return readonly(today)
}
