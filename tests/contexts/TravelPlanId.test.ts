import { describe, expect, it } from 'vitest'

import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanResponseSchema } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import { TravelPlanIdSchema } from '../../server/contexts/TravelPlanner/http/schemas/TravelPlanIdSchema'

const id = TravelPlanDemoIds.Naoshima
const response = {
    id,
    title:       '旅',
    destination_region_ids: ['kansai' as const],
    start_date:  '2026-11-01',
    end_date:    '2026-11-02',
    highlights:  [],
    visits:      [],
    status:      'draft'
}

describe('TravelPlanId の Client / Server contract', () => {
  it.each(Object.values(TravelPlanDemoIds))('固定 Seed %s は正規化なしで全 boundary が受理する', (value) => {
    expect(TravelPlanId.parse(value)).toBe(value)
    expect(TravelPlanId.isValid(value)).toBe(true)
    expect(TravelPlanIdSchema.parse(value)).toBe(value)
    expect(TravelPlanResponseSchema.parse({ ...response, id: value }).id).toBe(value)
  })

  it.each([
    '', 'demo', '00000000-0000-0000-0000-000000000000',
    id.toUpperCase(), ` ${id}`, `${id} `, `${id}\n`,
    id.replace('-708d-', '-408d-'), id.replace('-b034-', '-7034-'),
    `${id}?other`, `${id}#other`, `${id}/other`, `${id}%3Fother`, `${id}%253Fother`,
    id.replaceAll('-', ''), id.slice(0, -1) + 'g',
  ])('不正 ID %j は Domain / Client response / Server すべてが拒否する', (value) => {
    expect(TravelPlanId.isValid(value)).toBe(false)
    expect(() => TravelPlanId.parse(value)).toThrow(RangeError)
    expect(TravelPlanIdSchema.safeParse(value).success).toBe(false)
    expect(TravelPlanResponseSchema.safeParse({ ...response, id: value }).success).toBe(false)
  })

  it.each([undefined, null, 1, [], {}])('Route の非文字列 %j は受理しない', (value) => {
    expect(TravelPlanId.isValid(value)).toBe(false)
  })
})
