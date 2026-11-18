import { describe, expect, it } from 'vitest'

import { HeaderNavigationDestination } from '~/contexts/Analytics/kernel/Tracking/HeaderNavigationDestination'
import { createTracking } from '~/contexts/Analytics/kernel/Tracking/Tracking'
import { TrackingGtmAdapter } from '~/contexts/Analytics/kernel/Tracking/infrastructure/TrackingGtmAdapter'

describe('TrackingGtmAdapter (unwired example)', () => {
  it('dummyDataLayerにGTM向けsnake_case Event名だけを記録する', () => {
    const dummyDataLayer: Array<{ event: string }> = []
    const tracking = createTracking(
        new TrackingGtmAdapter(dummyDataLayer, () => true),
    )

    tracking.planCreateRequested()
    tracking.planCreateSucceeded()
    tracking.planCreateVisitAdded()
    tracking.headerNavigationClicked(HeaderNavigationDestination.Home)
    tracking.headerNavigationClicked(HeaderNavigationDestination.TravelPlanList)
    tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)
    tracking.placeListDataObserved()

    expect(dummyDataLayer).toEqual([
      { event: 'plan_create_requested' },
      { event: 'plan_create_succeeded' },
      { event: 'plan_create_visit_added' },
      { event: 'header_home_clicked' },
      { event: 'header_travel_plan_list_clicked' },
      { event: 'header_place_list_clicked' },
      { event: 'place_list_data_observed' },
    ])
    expect(Object.keys(dummyDataLayer[0]!)).toEqual(['event'])

    // デモ用。実際のGTM SDKやアプリのConsoleへは自動出力されない。
    console.info('[GTM example] dummyDataLayer:', dummyDataLayer)
  })

  it('Trackingへの同意がなければdummyDataLayerへpushしない', () => {
    const dummyDataLayer: Array<{ event: string }> = []
    let allowed = false
    const tracking = createTracking(
        new TrackingGtmAdapter(dummyDataLayer, () => allowed),
    )

    tracking.planCreateVisitAdded()
    tracking.headerNavigationClicked(HeaderNavigationDestination.Home)
    tracking.headerNavigationClicked(HeaderNavigationDestination.TravelPlanList)
    tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)
    expect(dummyDataLayer).toEqual([])
    console.info('[GTM example] tracking disabled (consent=false):', dummyDataLayer)

    allowed = true
    tracking.planCreateVisitAdded()
    expect(dummyDataLayer).toEqual([{ event: 'plan_create_visit_added' }])
  })

  it('dataLayerの同期例外をTrackingのNo-throw契約が隔離する', () => {
    const tracking = createTracking(
        new TrackingGtmAdapter({
            push() {
              throw new Error('GTM unavailable')
            },
        }, () => true),
    )

    expect(() => tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)).not.toThrow()
  })
})
