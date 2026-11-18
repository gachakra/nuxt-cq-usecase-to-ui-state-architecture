import { describe, expect, it } from 'vitest'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanDetailOverview } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanDetailOverview'

const plan = TravelPlan.create({
    id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
    title:       TravelPlanTitle.parse('海を歩く旅'),
    destinationRegionIds: [RegionId.Okinawa, RegionId.Kyushu],
    startDate:   '2026-11-03',
    endDate:     '2026-11-07',
    status:      TravelPlanStatus.Ready,
    description: '海沿いを散歩する。',
    highlights:  ['海岸散歩'],
    visits:      [],
})

describe('TravelPlanDetailOverview', () => {
  it('Domain と独立した表示文字列を構築し、日付表示と状態ラベルを保持する', () => {
    const overview = TravelPlanDetailOverview.from(plan)

    expect(overview).toMatchObject({
        title:          plan.title,
        destination:    '沖縄・九州',
        startDateLabel: '2026-11-03',
        endDateLabel:   '2026-11-07',
        statusLabel:    '準備完了',
        description:    plan.description,
    })
    expect(overview.highlights).toEqual(plan.highlights)
    expect(overview.highlights).not.toBe(plan.highlights)
    expect(overview).not.toHaveProperty('id')
    expect(overview).not.toHaveProperty('status')
  })

  it('未取得の空表現を成功した空Contentと区別し、Collection を共有しない', () => {
    const empty = TravelPlanDetailOverview.from(undefined)
    const another = TravelPlanDetailOverview.new()
    const acquired = TravelPlanDetailOverview.from(TravelPlan.create({
        ...plan,
        status:      TravelPlanStatus.Draft,
        description: undefined,
        highlights:  [],
    }))

    expect(empty).toEqual(another)
    expect(empty.highlights).not.toBe(another.highlights)
    expect(empty.statusLabel).toBe('')
    expect(empty.descriptionPlaceholder).toBe('')
    expect(empty.highlightsPlaceholder).toBe('')
    expect(acquired.statusLabel).toBe('下書き')
    expect(acquired.description).toBe('')
    expect(acquired.descriptionPlaceholder).toBe('まだ説明はありません。')
    expect(acquired.highlightsPlaceholder).toBe('ハイライトはまだありません。')
  })
})
