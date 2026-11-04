import { describe, expect, it } from 'vitest'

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
    tracking.placeListLinkClicked()

    expect(dummyDataLayer).toEqual([
      { event: 'plan_create_requested' },
      { event: 'plan_create_succeeded' },
      { event: 'plan_create_visit_added' },
      { event: 'place_list_link_clicked' },
    ])
    expect(Object.keys(dummyDataLayer[0]!)).toEqual(['event'])
  })

  it('Trackingへの同意がなければdummyDataLayerへpushしない', () => {
    const dummyDataLayer: Array<{ event: string }> = []
    let allowed = false
    const tracking = createTracking(
        new TrackingGtmAdapter(dummyDataLayer, () => allowed),
    )

    tracking.planCreateVisitAdded()
    expect(dummyDataLayer).toEqual([])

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

    expect(() => tracking.placeListLinkClicked()).not.toThrow()
  })
})
