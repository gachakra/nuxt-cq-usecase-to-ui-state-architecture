// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { TravelPlanVisitInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitInput'
import TravelPlanVisitInputComponent from '~/ui/components/TravelPlanVisitInput.vue'

const place: Place = {
    id: PlaceId.parse('01a16700-0000-7000-8000-000000000001'), name: '清水寺', locality: '京都', regionId: RegionId.Kansai,
}
const fixtures: { wrapper: VueWrapper, host: HTMLElement }[] = []

afterEach(() => {
  for (const { wrapper, host } of fixtures.splice(0)) {
    if (wrapper.exists()) {
      wrapper.unmount()
    }
    host.remove()
  }
})

function mountInput(places: readonly Place[] = [place]) {

  const visits = ref<TravelPlanVisitInput[]>([{ placeId: place.id }])
  const canEdit = ref(true)
  const host = document.createElement('div')
  document.body.append(host)
  const wrapper = mount(defineComponent({
      setup: () => () => h(TravelPlanVisitInputComponent, {
          modelValue: visits.value,
          places,
          canEdit: canEdit.value,
          'onUpdate:modelValue': value => { visits.value = value },
      }),
  }), { attachTo: host })
  fixtures.push({ wrapper, host })
  const outside = document.createElement('button')
  outside.textContent = '別の操作'
  host.append(outside)
  return { wrapper, visits, canEdit, outside }
}

function removeWithKeyboard(wrapper: VueWrapper): void {
  const button = wrapper.get<HTMLButtonElement>('.remove-item-button').element
  button.focus()
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
}

describe('未保存VisitのFocus意図の境界', () => {
  it('未知Placeの最後の行を除き実候補が0件なら、disabled Addではなく領域見出しへ戻す', async () => {
    const { wrapper, visits } = mountInput([])
    expect(wrapper.get('[aria-label="訪問予定"] li').text()).toContain('取得できない場所')
    const heading = wrapper.get('section[aria-labelledby="visit-input-title"] h2#visit-input-title')
    expect(heading.attributes('tabindex')).toBe('-1')
    removeWithKeyboard(wrapper)
    await flushPromises()
    expect(visits.value).toEqual([])
    expect(document.activeElement).toBe(heading.element)
    expect(wrapper.get<HTMLButtonElement>('.visit-input__add button').element.disabled).toBe(true)
  })

  it('DOM同期前に編集不可になったらFocus意図を破棄し、再開後も再生しない', async () => {
    const { wrapper, canEdit } = mountInput()
    removeWithKeyboard(wrapper)
    canEdit.value = false
    await flushPromises()
    expect(document.activeElement).not.toBe(wrapper.get('#visit-place').element)
    canEdit.value = true
    await flushPromises()
    expect(document.activeElement).not.toBe(wrapper.get('#visit-place').element)
  })

  it('利用者が別Controlへ移動した後はFocusを奪わない', async () => {
    const { wrapper, outside } = mountInput()
    removeWithKeyboard(wrapper)
    outside.focus()
    await flushPromises()
    expect(document.activeElement).toBe(outside)
  })

  it('Focus起点のないprogrammatic clickをKeyboard操作として強制しない', async () => {
    const { wrapper, outside, visits } = mountInput()
    outside.focus()
    wrapper.get('.remove-item-button').element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await flushPromises()
    expect(visits.value).toEqual([])
    expect(document.activeElement).toBe(outside)
  })

  it('編集不可の直接dispatchでは値を変えない', async () => {
    const { wrapper, canEdit, visits } = mountInput()
    canEdit.value = false
    await flushPromises()
    wrapper.get('.remove-item-button').element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await flushPromises()
    expect(visits.value).toEqual([{ placeId: place.id }])
  })

  it('DOM同期を待つ間にunmountされたら新しい画面のFocusを変えない', async () => {
    const { wrapper, outside } = mountInput()
    removeWithKeyboard(wrapper)
    wrapper.unmount()
    outside.focus()
    await flushPromises()
    expect(document.activeElement).toBe(outside)
  })
})
