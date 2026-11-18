import { renderToString } from '@vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'

import { HeaderNavigationDestination } from '~/contexts/Analytics/kernel/Tracking/HeaderNavigationDestination'
import { registerTracking, useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'

describe('Tracking SSR composition', () => {
  it('登録済みの記録先も SSR では使用せず、描画に副作用を起こさない', async () => {
    const app = createSSRApp({
        setup() {
          const tracking = useTracking()
          tracking.planCreateRequested()
          tracking.planCreateSucceeded()
          tracking.planCreateVisitAdded()
          tracking.headerNavigationClicked(HeaderNavigationDestination.Home)
          tracking.headerNavigationClicked(HeaderNavigationDestination.TravelPlanList)
          tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)
          tracking.placeListDataObserved()
          return () => h('p', '旅行プランを作成')
        },
    })
    const record = vi.fn()
    registerTracking(app, { record })

    await expect(renderToString(app)).resolves.toBe('<p>旅行プランを作成</p>')
    expect(record).not.toHaveBeenCalled()
  })
})
