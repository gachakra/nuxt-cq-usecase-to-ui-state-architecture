import { renderToString } from '@vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'

import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { Toast } from '~/ui/feedback/Toast'
import OverviewPage from '~/ui/pages/index.vue'
import ListPage from '~/ui/pages/travel-plans/index.vue'
import PlacePage from '~/ui/pages/places/index.vue'
import DetailPage from '~/ui/pages/travel-plans/[id]/index.vue'
import EditPage from '~/ui/pages/travel-plans/[id]/edit.vue'
import CreatePage from '~/ui/pages/travel-plans/new.vue'
import TravelPlanVisits from '~/ui/widgets/TravelPlanVisits.vue'

vi.mock('#imports', async () => {
  const { shallowRef } = await import('vue')
  return {
    $fetch: vi.fn(),
    definePageMeta: vi.fn(),
    useHead: vi.fn(),
    useRoute: () => ({ params: { id: '01a162e1-5b04-708d-b034-8f69ae651789' } }),
    navigateTo: vi.fn(),
    // SSR 登録時の既存 Error を immediate watcher が観測する fixture。
    // asyncData の取得・dedupe は Page integration / 実ブラウザで別に検証する。
    useAsyncData: () => ({
      data: shallowRef(),
      error: shallowRef(new Error('private SSR failure')),
      status: shallowRef('error'),
      pending: shallowRef(false),
      clear: vi.fn(),
      execute: vi.fn(),
      refresh: vi.fn(),
    }),
  }
})

vi.mock('vue-router', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    RouterLink: defineComponent({
      setup(_props, { slots }) {
        return () => h('a', slots.default?.())
      },
    }),
  }
})

describe('TravelPlanner の Query failure SSR', () => {
  it.each([
    ['Overview', OverviewPage], ['List', ListPage], ['Place', PlacePage],
    ['Detail', DetailPage], ['Edit', EditPage], ['Create', CreatePage], ['Visits', TravelPlanVisits],
  ] as const)('%s は Inline の取得不能状態を SSR で描画し、Toast は送信しない', async (_label, component) => {
    const toast: Toast = { success: vi.fn(), error: vi.fn() }
    const app = createSSRApp(component, component === TravelPlanVisits ? {
      planId: TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
      placesQueryKey: 'ssr:places',
      visits: [],
    } : {})
    Toast.register(app, toast)
    registerTravelPlanRepository(app, {}, {
      list: vi.fn(), create: vi.fn(), findById: vi.fn(), rename: vi.fn(), update: vi.fn(),
    })
    registerPlaceRepository(app, {}, { list: vi.fn() })
    registerTravelPlanVisitRepository(app, {}, { list: vi.fn(), add: vi.fn(), remove: vi.fn() })
    const html = await renderToString(app)
    expect(html).toContain('role="alert"')
    expect(html).toMatch(/読み込みに失敗|読み込めません/)
    expect(html).not.toContain('private SSR failure')
    expect(toast.error).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })
})
