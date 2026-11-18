import { computed, ref } from 'vue'
import { describe, expect, it } from 'vitest'

import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'
import { useLoadingLabel } from '~/ui/support/feedback/useLoadingLabel'

describe('useLoadingLabel', () => {
  it('Pending がなければ Default、複数 Pending では定義したキーの順を優先する', () => {
    const visitAddPending = ref(false)
    const planFindPending = ref(false)
    const placeListPending = ref(false)
    const label = useLoadingLabel({
        TravelPlanVisitAdd: [visitAddPending],
        TravelPlanFetch:    [planFindPending],
        PlaceFetch:         [placeListPending],
    })

    expect(label.value).toBe(LoadingLabel.Default)

    placeListPending.value = true
    expect(label.value).toBe(LoadingLabel.PlaceFetch)

    planFindPending.value = true
    expect(label.value).toBe(LoadingLabel.TravelPlanFetch)

    visitAddPending.value = true
    expect(label.value).toBe(LoadingLabel.TravelPlanVisitAdd)

    visitAddPending.value = false
    expect(label.value).toBe(LoadingLabel.TravelPlanFetch)

    planFindPending.value = false
    placeListPending.value = false
    expect(label.value).toBe(LoadingLabel.Default)
  })

  it('同じ Label に対応する複数 Ref は OR として評価する', () => {
    const planFindPending = ref(false)
    const planListPending = ref(false)
    const label = useLoadingLabel({
        TravelPlanFetch: [planFindPending, planListPending],
    })

    expect(label.value).toBe(LoadingLabel.Default)
    planListPending.value = true
    expect(label.value).toBe(LoadingLabel.TravelPlanFetch)
    planListPending.value = false
    planFindPending.value = true
    expect(label.value).toBe(LoadingLabel.TravelPlanFetch)
    planFindPending.value = false
    expect(label.value).toBe(LoadingLabel.Default)
  })

  it('ComputedRef の変化にも追従し、関係しない Execution を変更しない', () => {
    const pending = ref(false)
    const label = useLoadingLabel({
        TravelPlanSave: [computed(() => pending.value)],
    })

    expect(label.value).toBe(LoadingLabel.Default)
    pending.value = true
    expect(label.value).toBe(LoadingLabel.TravelPlanSave)
    expect(pending.value).toBe(true)
  })
})
