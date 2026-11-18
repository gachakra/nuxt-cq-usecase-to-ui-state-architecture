// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive, watch } from 'vue'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import TravelPlanVisits from '~/ui/components/TravelPlanVisits.vue'

const place = {
    id:       PlaceId.parse('01a16700-0000-7000-8000-000000000001'),
    name:     '清水寺',
    locality: '京都市東山区',
    regionId: RegionId.Kansai,
}

function createProps() {
  return {
      visits:          [],
      availablePlaces: [place],
      hasPlaceError:   false,
      hasPlanError:    false,
      isPending:       false,
      interactionReleased: true,
      ownsReleasedModalFocus: () => false,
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

  it('Visit が0件でも領域の見出しを保ち、指定のレベルで Empty State を案内する', async () => {
    const wrapper = mount(TravelPlanVisits, { props: createProps() })

    expect(wrapper.get('h3#visit-title').text()).toBe('訪問予定の場所')
    expect(wrapper.get('#visit-title').attributes('tabindex')).toBe('-1')
    expect(wrapper.attributes('aria-labelledby')).toBe('visit-title')
    expect(wrapper.text()).toContain('訪問予定はまだありません。')

    await wrapper.setProps({ headingLevel: 'h2' })
    expect(wrapper.get('h2#visit-title').attributes('tabindex')).toBe('-1')
    expect(wrapper.attributes('aria-labelledby')).toBe('visit-title')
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


const focusFixtures: { wrapper: VueWrapper, host: HTMLElement }[] = []

afterEach(() => {
  for (const { wrapper, host } of focusFixtures.splice(0)) {
    if (wrapper.exists()) {
      wrapper.unmount()
    }
    host.remove()
  }
  vi.restoreAllMocks()
})

function mountRemovalFocus() {

  const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')
  const records = [1, 2, 3].map(index => ({
      id:           TravelPlanVisitId.parse(`01a16700-0000-7000-8000-00000000000${index}`),
      travelPlanId: planId,
      placeId:      PlaceId.parse(`01a16700-0000-7000-8000-00000000000${index}`),
      place:        { ...place, name: `場所 ${index}`, id: PlaceId.parse(`01a16700-0000-7000-8000-00000000000${index}`) },
  }))
  const state = reactive({
      visits: records,
      isPending: false,
      disabledIds: [] as TravelPlanVisitId[],
  })
  const completion = Promise.withResolvers<void>()
  const remove = vi.fn(async () => {
    state.isPending = true
    await completion.promise
  })
  const host = document.createElement('div')
  document.body.append(host)
  const wrapper = mount(defineComponent({
      setup: () => () => h(TravelPlanVisits, {
          ...createProps(),
          visits: state.visits,
          isPending: state.isPending,
          canAddVisits: !state.isPending,
          canRemoveVisit: id => !state.isPending
              && !state.disabledIds.includes(id)
              && state.visits.some(visit => visit.id === id),
          removeVisit: remove,
      }),
  }), { attachTo: host })
  const component = wrapper.getComponent(TravelPlanVisits)
  const outside = document.createElement('button')
  outside.textContent = '別の操作'
  host.append(outside)
  focusFixtures.push({ wrapper, host })
  return { wrapper, component, state, completion, remove, outside, records }
}

function keyboardRemoval(component: VueWrapper): void {
  const button = component.get<HTMLButtonElement>('.remove-item-button').element
  button.focus()
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
}

describe('非同期Visit削除のFocus意図', () => {
  it('次の行がdisabledなら、その次のenabled Removeへ進む', async () => {
    const { component, state, completion, records } = mountRemovalFocus()
    state.disabledIds = [records[1]!.id]
    await flushPromises()
    keyboardRemoval(component)
    await flushPromises()
    state.visits = records.slice(1)
    completion.resolve()
    state.isPending = false
    await flushPromises()
    expect(document.activeElement).toBe(component.findAll('.remove-item-button')[1]!.element)
  })

  it('待機中に別Controlへ移動した場合、完了後もそのFocusを保つ', async () => {
    const { component, state, completion, outside, records } = mountRemovalFocus()
    keyboardRemoval(component)
    await flushPromises()
    outside.focus()
    state.visits = records.slice(1)
    completion.resolve()
    state.isPending = false
    await flushPromises()
    expect(document.activeElement).toBe(outside)
    state.visits = [...state.visits]
    await flushPromises()
    expect(document.activeElement).toBe(outside)
  })

  it('post同期中に再Pendingとなる同じ削除は待機し、全Pending解除までFocusを移さない', async () => {
    const { component, state, completion, records } = mountRemovalFocus()
    keyboardRemoval(component)
    await flushPromises()
    const next = component.findAll<HTMLButtonElement>('.remove-item-button')[1]!.element
    const focus = vi.spyOn(next, 'focus')
    const stop = watch(() => state.isPending, pending => {
      if (!pending) {
        state.isPending = true
      }
    }, { flush: 'post' })
    state.visits = records.slice(1)
    completion.resolve()
    state.isPending = false
    await flushPromises()
    expect(state.isPending).toBe(true)
    expect(focus).not.toHaveBeenCalled()
    stop()
    state.isPending = false
    await flushPromises()
    expect(document.activeElement).toBe(next)
  })

  it('別OperationでFocusが移った後の再Pending完了では古い削除意図を再生しない', async () => {
    const { component, state, completion, outside, records } = mountRemovalFocus()
    keyboardRemoval(component)
    await flushPromises()
    state.visits = records.slice(1)
    completion.resolve()
    outside.focus()
    state.isPending = false
    await flushPromises()
    state.isPending = true
    await flushPromises()
    state.isPending = false
    await flushPromises()
    expect(document.activeElement).toBe(outside)
  })

  it('unmount後のCommand完了では新しい画面のFocusに触れない', async () => {
    const { wrapper, component, completion, outside, state } = mountRemovalFocus()
    keyboardRemoval(component)
    await flushPromises()
    wrapper.unmount()
    outside.focus()
    completion.resolve()
    state.isPending = false
    await flushPromises()
    expect(document.activeElement).toBe(outside)
  })

  it('DOM更新前でも親のguardがfalseなら直接dispatchからCommandを開始しない', async () => {
    const { component, state, remove } = mountRemovalFocus()
    const button = component.get<HTMLButtonElement>('.remove-item-button').element
    button.focus()
    state.isPending = true
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await flushPromises()
    expect(remove).not.toHaveBeenCalled()
    expect(state.visits).toHaveLength(3)
  })
})
