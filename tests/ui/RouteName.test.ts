import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { RouteName } from '~/ui/support/navigation/RouteName'

/**
 * Nuxt の静的 route name 抽出を壊さず、Navigation の定数と Page 定義の乖離を検知する。
 * 実際の route generation / SSR / SPA navigation は Nuxt build・ブラウザで別途検証する。
 */
const explicitRoutes = [
  { name: RouteName.PlaceList, page: 'app/ui/pages/places/index.vue' },
  { name: RouteName.TravelPlanList, page: 'app/ui/pages/travel-plans/index.vue' },
  { name: RouteName.TravelPlanCreate, page: 'app/ui/pages/travel-plans/new.vue' },
  { name: RouteName.TravelPlanDetail, page: 'app/ui/pages/travel-plans/[id]/index.vue' },
  { name: RouteName.TravelPlanEdit, page: 'app/ui/pages/travel-plans/[id]/edit.vue' },
  { name: RouteName.TravelPlanBudget, page: 'app/ui/pages/travel-plans/[id]/budget.vue' },
] as const

describe('RouteName', () => {
  it('defines unique names for navigation', () => {
    expect(new Set(Object.values(RouteName)).size).toBe(Object.keys(RouteName).length)
  })

  it('uses the implicit index route for Home', () => {
    expect(RouteName.Home).toBe('index')
    expect(existsSync(resolve('app/ui/pages/index.vue'))).toBe(true)
  })

  it.each(explicitRoutes)('matches the static Page meta for $name', ({ name, page }) => {
    const source = readFileSync(resolve(page), 'utf8')

    expect(source).toContain('definePageMeta({')
    // 値の列揃えによる空白幅に依存せず、静的な route name を照合する。
    expect(source).toMatch(new RegExp("name:\\s*'" + name + "'"))
  })

  it('removes the legacy edit route entirely', () => {
    expect(existsSync(resolve('app/ui/pages/travel-plan/edit.vue'))).toBe(false)
  })
})
