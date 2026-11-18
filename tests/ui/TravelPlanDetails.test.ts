// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanDetailOverview } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanDetailOverview'
import TravelPlanDetails from '~/ui/components/TravelPlanDetails.vue'

const plan = TravelPlan.create({
    id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
    title:       TravelPlanTitle.parse('海を歩く旅'),
    destinationRegionIds: [RegionId.Okinawa, RegionId.Kyushu],
    startDate:   '2026-11-03',
    endDate:     '2026-11-07',
    status:      TravelPlanStatus.Ready,
    description: '初日は海沿いを散歩する。',
    highlights:  ['海岸散歩', '市場散策'],
    visits:      [],
})

describe('TravelPlanDetails', () => {
  it('displays an adapted Overview without editing controls', () => {
    const wrapper = mount(TravelPlanDetails, { props: { overview: TravelPlanDetailOverview.from(plan) } })

    expect(wrapper
        .get('h2')
        .text()).toBe('海を歩く旅')
    expect(wrapper.text()).toContain('沖縄')
    expect(wrapper.text()).toContain('準備完了')
    expect(wrapper.text()).toContain('2026-11-03')
    expect(wrapper.text()).toContain('2026-11-07')
    expect(wrapper.text()).toContain('初日は海沿いを散歩する。')
    expect(wrapper
        .findAll('li')
        .map(item => item.text())).toEqual(['海岸散歩', '市場散策'])
    expect(wrapper
        .find('form')
        .exists()).toBe(false)
    expect(wrapper
        .find('input')
        .exists()).toBe(false)
  })

  it('renders empty descriptions/highlights without inventing values', () => {
    const wrapper = mount(TravelPlanDetails, {
        props: {
            overview: TravelPlanDetailOverview.from(TravelPlan.create({
                ...plan,
                description: undefined,
                highlights:  [],
                status:      TravelPlanStatus.Draft,
            })),
        },
    })

    expect(wrapper.text()).toContain('下書き')
    expect(wrapper.text()).toContain('まだ説明はありません。')
    expect(wrapper.text()).toContain('ハイライトはまだありません。')
    expect(wrapper.findAll('li')).toHaveLength(0)
  })

  it('未取得でも同じ詳細構造を mount し、取得済み空状態や Domain status を偽装しない', () => {
    const wrapper = mount(TravelPlanDetails, {
        props: { overview: TravelPlanDetailOverview.new() },
    })

    expect(wrapper
        .find('.travel-plan-details')
        .exists()).toBe(true)
    expect(wrapper
        .get('#travel-plan-title')
        .text()).toBe('')
    expect(wrapper.findAll('dl > div')).toHaveLength(2)
    expect(wrapper.findAll('.travel-plan-details__section')).toHaveLength(2)
    expect(wrapper.text()).not.toMatch(/下書き|準備完了|まだ説明はありません|ハイライトはまだありません/)
  })

})
