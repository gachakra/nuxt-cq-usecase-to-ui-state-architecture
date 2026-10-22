import { describe, expect, it } from 'vitest'

import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'

const values: TravelPlan = {
  id: TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
  status: TravelPlanStatus.Draft,
  title: TravelPlanTitle.parse('秋の旅'),
  destination: '直島',
  startDate: '2026-10-11',
  endDate: '2026-10-14',
  highlights: ['美術館'],
}

describe('TravelPlan の値構築', () => {
  it.each([{}, { description: undefined }, { description: '補足' }])('create は %j の presence を保ち、配列を共有しない', (description) => {
    const source = Object.freeze({ ...values, ...description, highlights: Object.freeze(['美術館']) })
    const created = TravelPlan.create(source)
    expect(created).toEqual(source)
    expect(created).not.toBe(source)
    expect(created.highlights).not.toBe(source.highlights)
    expect(Object.hasOwn(created, 'description')).toBe(Object.hasOwn(source, 'description'))
  })
})
