// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import type { TrackingAdapter } from '~/contexts/Analytics/kernel/Tracking/Tracking'
import { TrackingEvent } from '~/contexts/Analytics/kernel/Tracking/TrackingEvent'
import { registerTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import DefaultLayout from '~/ui/layouts/default.vue'
import { RouteName } from '~/ui/support/navigation/RouteName'

vi.mock('#imports', async () => {
  const { useRoute } = await import('vue-router')
  return { useRoute }
})

async function mountLayout(record: TrackingAdapter['record']) {

  const component = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes:  [
      { path: '/', name: RouteName.Home, component },
      { path: '/travel-plans', name: RouteName.TravelPlanList, component },
      { path: '/travel-plans/new', name: RouteName.TravelPlanCreate, component },
      { path: '/travel-plans/:id', name: RouteName.TravelPlanDetail, component },
      { path: '/travel-plans/:id/edit', name: RouteName.TravelPlanEdit, component },
      { path: '/travel-plans/:id/budget', name: RouteName.TravelPlanBudget, component },
      { path: '/places', name: RouteName.PlaceList, component },
    ],
  })
  await router.push({ name: RouteName.TravelPlanList })
  await router.isReady()

  const layout = mount(DefaultLayout, {
    global: {
      plugins: [
        router,
        { install(app) { registerTracking(app, { record }) } },
      ],
    },
  })
  return { layout, router }
}

describe('共通HeaderのNavigation計測', () => {
  it('現在位置のある3リンクを行き先別に計測し、ブランドは記録しない', async () => {
    const record = vi.fn()
    const { layout, router } = await mountLayout(record)

    try {
      const menu = layout.get('nav[aria-label="メインナビゲーション"]')
      const links = menu.findAll('a')
      expect(links.map(link => link.text())).toEqual(['ホーム', '旅行プラン一覧', '場所の一覧'])
      expect(links.map(link => link.attributes('href'))).toEqual(['/', '/travel-plans', '/places'])
      expect(menu.get('[aria-current="page"]').text()).toBe('旅行プラン一覧')
      expect(record).not.toHaveBeenCalled()

      const targets = [RouteName.Home, RouteName.TravelPlanList, RouteName.PlaceList]
      for (const [index, link] of links.entries()) {
        await link.trigger('click')
        await flushPromises()
        expect(router.currentRoute.value.name).toBe(targets[index])
        expect(menu.get('[aria-current="page"]').element).toBe(link.element)
      }

      const brandGroup = layout.get('.site-header__inner > .brand-group')
      const brand = brandGroup.get('a[aria-label="Michi #nuxt ホーム"]')
      expect(brand.get('.brand-wordmark').text()).toBe('Michi #nuxt')
      expect(brandGroup.get('.prototype-label').text()).toBe('Architecture prototype')
      expect(brandGroup.element.nextElementSibling).toBe(menu.element)
      await brand.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.name).toBe(RouteName.Home)
      expect(record.mock.calls).toEqual([
        [TrackingEvent.HeaderHomeClicked],
        [TrackingEvent.HeaderTravelPlanListClicked],
        [TrackingEvent.HeaderPlaceListClicked],
      ])
    }
    finally {
      layout.unmount()
    }
  })

  it('プラン配下の画面では一覧リンクが現在のセクションを表す', async () => {

    const record = vi.fn()
    const { layout, router } = await mountLayout(record)

    try {
      const plansLink = layout.get('nav a[href="/travel-plans"]')
      expect(plansLink.attributes('aria-current')).toBe('page')

      for (const href of ['/travel-plans/new', '/travel-plans/1', '/travel-plans/1/edit', '/travel-plans/1/budget']) {
        await router.push(href)
        await flushPromises()
        expect(plansLink.attributes('aria-current')).toBe('location')
      }

      await router.push({ name: RouteName.PlaceList })
      await flushPromises()
      expect(plansLink.attributes('aria-current')).toBeUndefined()
      expect(layout.get('nav a[aria-current="page"]').text()).toBe('場所の一覧')
      expect(record).not.toHaveBeenCalled()
    }
    finally {
      layout.unmount()
    }
  })

  it.each(['sync throw', 'pending rejection'] as const)('記録が %s でも元のリンクは記録完了を待たずに遷移する', async (failure) => {
    const delivery = Promise.withResolvers<void>()
    const record = vi.fn(() => {
      if (failure === 'sync throw') {
        throw new Error('tracking unavailable')
      }
      return delivery.promise
    })
    const { layout, router } = await mountLayout(record)

    try {
      await layout.get('nav a[href="/places"]').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.name).toBe(RouteName.PlaceList)
      expect(record).toHaveBeenCalledExactlyOnceWith(TrackingEvent.HeaderPlaceListClicked)

      if (failure === 'pending rejection') {
        delivery.reject(new Error('tracking delivery failed'))
        await flushPromises()
        expect(router.currentRoute.value.name).toBe(RouteName.PlaceList)
      }
    }
    finally {
      layout.unmount()
    }
  })
})
