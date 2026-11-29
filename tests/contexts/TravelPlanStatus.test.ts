import { describe, expect, it } from 'vitest'

import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanStatus'
import { TravelPlanArchiveStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanArchiveStatus'
import { TravelPlanTemporalStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanTemporalStatus'

describe('TravelPlanStatus', () => {
  it('独立した状態 Concept を元の参照で公開する', () => {
    expect(TravelPlanStatus.Temporal).toBe(TravelPlanTemporalStatus)
    expect(TravelPlanStatus.Archive).toBe(TravelPlanArchiveStatus)
    expect(TravelPlanStatus.Archive).toEqual({ Unarchived: 'unarchived', Archived: 'archived' })
    expect(TravelPlanStatus).not.toHaveProperty('from')
  })

  it.each([
    ['2026-11-02', '2026-11-05', '2026-11-01', TravelPlanStatus.Temporal.Upcoming],
    ['2026-11-02', '2026-11-05', '2026-11-02', TravelPlanStatus.Temporal.Ongoing],
    ['2026-11-02', '2026-11-05', '2026-11-03', TravelPlanStatus.Temporal.Ongoing],
    ['2026-11-02', '2026-11-05', '2026-11-05', TravelPlanStatus.Temporal.Ongoing],
    ['2026-11-02', '2026-11-05', '2026-11-06', TravelPlanStatus.Temporal.Past],
    ['2026-11-02', '2026-11-02', '2026-11-02', TravelPlanStatus.Temporal.Ongoing],
    ['2026-11-02', undefined, '2026-11-01', TravelPlanStatus.Temporal.Upcoming],
    ['2026-11-02', undefined, '2026-11-02', TravelPlanStatus.Temporal.Ongoing],
    ['2026-11-02', undefined, '2027-12-15', TravelPlanStatus.Temporal.Ongoing],
  ] as const)('出発日 %s、帰着日 %s、基準日 %s を %s に分類する', (startDate, endDate, today, expected) => {
    expect(TravelPlanStatus.Temporal.from({ startDate, endDate }, today)).toBe(expected)
  })
})
