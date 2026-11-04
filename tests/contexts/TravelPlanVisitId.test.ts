import { describe, expect, it } from 'vitest'

import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { TravelPlanVisitResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanVisitResponseSchema'
import { TravelPlanVisitIdSchema } from '../../server/contexts/TravelPlanner/http/schemas/TravelPlanVisitIdSchema'

const id = '01a16700-0000-7000-8000-000000000001'

describe('Visit identity の Client / Server transport boundary', () => {
  it('canonical UUIDv7を正規化せず受理する', () => {
    expect(TravelPlanVisitId.parse(id)).toBe(id)
    expect(TravelPlanVisitIdSchema.parse(id)).toBe(id)
    expect(TravelPlanVisitResponseSchema.parse({ id, place_id: id }).id).toBe(id)
  })

  it.each([undefined, null, 1, '', 'demo', id.toUpperCase(), ` ${id}`, `${id}?query`, id.replace('-7000-', '-4000-')])('不正Visit ID %jを全境界で拒否する', value => {
    expect(TravelPlanVisitId.isValid(value)).toBe(false)
    expect(TravelPlanVisitIdSchema.safeParse(value).success).toBe(false)
    expect(TravelPlanVisitResponseSchema.safeParse({ id: value, place_id: id }).success).toBe(false)
  })
})
