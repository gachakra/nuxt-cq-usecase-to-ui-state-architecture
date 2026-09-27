import { describe, expect, it } from 'vitest'

import type { TravelPlanOverview } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanOverview'
import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'

const overview: TravelPlanOverview = {
  dateRange: '10月11日 — 10月14日',
  destination: '直島',
  durationLabel: '4日間',
  highlights: ['美術館'],
  id: 'demo',
  statusLabel: '下書き',
  title: '秋の旅',
}

describe('TravelPlan presentation models', () => {
  it('converts an overview into immutable rename form input', () => {
    const initial = TravelPlanRenameForm.fromOverview(overview)
    const edited = TravelPlanRenameForm.copy(initial, {
      title: '瀬戸内の旅',
    })

    expect(initial).toEqual({ title: '秋の旅' })
    expect(TravelPlanRenameForm.toInput(edited)).toEqual({
      title: '瀬戸内の旅',
    })
  })
})
