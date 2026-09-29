import { describe, expect, it } from 'vitest'

import { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'

const travelPlan = TravelPlan.new({
  destination: '直島',
  endDate: '2026-10-14',
  highlights: ['美術館'],
  id: TravelPlanId.parse('demo'),
  startDate: '2026-10-11',
  status: TravelPlanStatus.Draft,
  title: TravelPlanTitle.parse('秋の旅'),
})

describe('TravelPlan presentation models', () => {
  it('converts the current TravelPlan into immutable rename form input', () => {
    const initial = TravelPlanRenameForm.fromTravelPlan(travelPlan)
    const edited = TravelPlanRenameForm.copy(initial, {
      title: '瀬戸内の旅',
    })

    expect(initial).toEqual({ title: '秋の旅' })
    expect(TravelPlanRenameForm.toInput(edited, travelPlan.id)).toEqual({
      planId: travelPlan.id,
      title: '瀬戸内の旅',
    })
  })
})
