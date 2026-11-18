// @vitest-environment happy-dom
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createApp, createSSRApp, h } from 'vue'

import { HeaderNavigationDestination } from '~/contexts/Analytics/kernel/Tracking/HeaderNavigationDestination'
import { TrackingEvent } from '~/contexts/Analytics/kernel/Tracking/TrackingEvent'
import { TrackingInMemoryAdapter } from '~/contexts/Analytics/kernel/Tracking/infrastructure/TrackingInMemoryAdapter'
import { registerTracking, useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'

describe('Tracking client composition', () => {
  it('未登録の app では no-op となり、記録は登録元の app に分離する', () => {
    const first = createApp({})
    const second = createApp({})
    const missing = createApp({})
    const firstAdapter = new TrackingInMemoryAdapter()
    const secondAdapter = new TrackingInMemoryAdapter()
    registerTracking(first, firstAdapter)
    registerTracking(second, secondAdapter)

    first.runWithContext(useTracking).planCreateRequested()
    second.runWithContext(useTracking).planCreateSucceeded()
    expect(() => missing.runWithContext(useTracking).planCreateSucceeded()).not.toThrow()
    expect(() => missing.runWithContext(useTracking).headerNavigationClicked(HeaderNavigationDestination.Home)).not.toThrow()

    expect(firstAdapter.count(TrackingEvent.PlanCreateRequested)).toBe(1)
    expect(firstAdapter.count(TrackingEvent.PlanCreateSucceeded)).toBe(0)
    expect(secondAdapter.count(TrackingEvent.PlanCreateRequested)).toBe(0)
    expect(secondAdapter.count(TrackingEvent.PlanCreateSucceeded)).toBe(1)
  })

  it('Headerの行き先別クリックをForm操作や場所一覧data観測から独立して記録する', () => {
    const app = createApp({})
    const adapter = new TrackingInMemoryAdapter()
    registerTracking(app, adapter)
    const tracking = app.runWithContext(useTracking)
    tracking.planCreateVisitAdded()
    tracking.headerNavigationClicked(HeaderNavigationDestination.Home)
    tracking.headerNavigationClicked(HeaderNavigationDestination.TravelPlanList)
    tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)
    tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)
    tracking.placeListDataObserved()
    expect(adapter.count(TrackingEvent.PlanCreateVisitAdded)).toBe(1)
    expect(adapter.count(TrackingEvent.HeaderHomeClicked)).toBe(1)
    expect(adapter.count(TrackingEvent.HeaderTravelPlanListClicked)).toBe(1)
    expect(adapter.count(TrackingEvent.HeaderPlaceListClicked)).toBe(2)
    expect(adapter.count(TrackingEvent.PlaceListDataObserved)).toBe(1)
    expect(adapter.count(TrackingEvent.PlanCreateRequested)).toBe(0)
  })

  it('hydration で記録せず、hydrate 後の操作は一件ずつ記録する', async () => {
    const component = {
        setup() {
          const tracking = useTracking()
          return () => h('button', { onClick: tracking.planCreateRequested }, '作成する')
        },
    }
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp(component))
    const app = createSSRApp(component)
    const record = vi.fn()
    registerTracking(app, { record })

    app.mount(container)
    try {
      expect(record).not.toHaveBeenCalled()
      container.querySelector('button')!.click()
      expect(record).toHaveBeenCalledExactlyOnceWith(TrackingEvent.PlanCreateRequested)
    }
    finally {
      app.unmount()
    }
  })

  it('集約 status が Pending のままでも、並行した同一結果の成功を個別に記録する', async () => {
    const app = createApp({})
    const record = vi.fn()
    registerTracking(app, { record })
    const tracking = app.runWithContext(useTracking)
    const command = createCommandExecution({
        execute: (operation: Promise<string>) => operation,
    })
    const first = Promise.withResolvers<string>()
    const second = Promise.withResolvers<string>()
    const stop = command.watch({ onSuccess: tracking.planCreateSucceeded })

    try {
      const firstRun = command.execute(first.promise)
      const secondRun = command.execute(second.promise)
      second.resolve('same result')
      await expect(secondRun).resolves.toBe('same result')
      expect(command.isPending.value).toBe(true)
      expect(record).toHaveBeenCalledExactlyOnceWith(TrackingEvent.PlanCreateSucceeded)

      first.resolve('same result')
      await expect(firstRun).resolves.toBe('same result')
      expect(command.isSuccess.value).toBe(true)
      expect(record.mock.calls).toEqual([[TrackingEvent.PlanCreateSucceeded], [TrackingEvent.PlanCreateSucceeded]])
    }
    finally {
      stop()
    }
  })
})
