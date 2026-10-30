// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import TravelPlanVisits from '~/ui/components/TravelPlanVisits.vue'

const place = {
    id:       PlaceId.parse('01a16700-0000-7000-8000-000000000001'),
    name:     '清水寺',
    locality: '京都市東山区',
}

function createProps() {
  return {
      visits:          [],
      availablePlaces: [place],
      hasPlaceError:   false,
      canAddVisits:    true,
      canRetryPlaces:  false,
      canAddVisit:     (placeId: PlaceId | undefined) => placeId === place.id,
      canRemoveVisit:  vi.fn(() => false),
      addVisit:        vi.fn(async () => false),
      removeVisit:     vi.fn(async () => undefined),
      retryPlaces:     vi.fn(async () => undefined),
  }
}

describe('親の data / state / Action を受け取る TravelPlanVisits', () => {
  it('provider なしで描画し、Action failure は選択保持・success はその選択を解除する', async () => {
    const props = createProps()
    const wrapper = mount(TravelPlanVisits, {
        props,
    })
    const select = wrapper.get<HTMLSelectElement>('#visit-place')
    await select.setValue(place.id)
    await wrapper
        .get('.visit-form')
        .trigger('submit')
    await flushPromises()
    expect(props.addVisit).toHaveBeenCalledExactlyOnceWith(place.id)
    expect(select.element.value).toBe(place.id)

    props.addVisit.mockResolvedValueOnce(true)
    await wrapper
        .get('.visit-form')
        .trigger('submit')
    await flushPromises()
    expect(select.element.value).toBe('')
    expect(props.availablePlaces).toEqual([place])
    wrapper.unmount()
  })

  it('Find 未取得では Visit を0件と確定表示しない', () => {
    const props = { ...createProps(), visits: undefined, hasPlaceError: true, canAddVisits: false }
    const wrapper = mount(TravelPlanVisits, { props })

    expect(wrapper.text()).toContain('追加候補の場所を読み込めませんでした。')
    expect(wrapper.text()).not.toContain('訪問予定はまだありません。')
    wrapper.unmount()
  })

  it('利用可能な Data がそろい Visit が0件なら Empty State を表示する', () => {
    const wrapper = mount(TravelPlanVisits, { props: createProps() })

    expect(wrapper.text()).toContain('訪問予定はまだありません。')
    wrapper.unmount()
  })

  it('親の availability を Button と直接 submit guard の両方で利用する', async () => {
    const props = { ...createProps(), canAddVisits: false, canAddVisit: () => false }
    const wrapper = mount(TravelPlanVisits, {
        props,
    })
    await wrapper
        .get('#visit-place')
        .setValue(place.id)
    expect(wrapper
        .get('.visit-form fieldset')
        .attributes('disabled')).toBeDefined()
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(true)
    await wrapper
        .get('.visit-form')
        .trigger('submit')
    expect(props.addVisit).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
