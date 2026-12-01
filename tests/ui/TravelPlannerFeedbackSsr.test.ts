import { renderToString } from '@vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanListUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanListUseCaseError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import { Toast } from '~/ui/support/feedback/Toast'
import HomePage from '~/ui/pages/index.vue'
import ListPage from '~/ui/pages/travel-plans/index.vue'
import PlacePage from '~/ui/pages/places/index.vue'
import DetailPage from '~/ui/pages/travel-plans/[id]/index.vue'
import EditPage from '~/ui/pages/travel-plans/[id]/edit.vue'
import CreatePage from '~/ui/pages/travel-plans/new.vue'

const { readSsrData, readSsrStatus, readSsrError, recordSsrState, routeRegion } = vi.hoisted(() => ({
  readSsrData:    vi.fn<() => readonly TravelPlan[] | readonly Place[] | undefined>(),
  readSsrStatus:  vi.fn<() => 'pending' | 'success' | 'error' | undefined>(),
  readSsrError:   vi.fn<() => Error | undefined>(),
  recordSsrState: vi.fn<(key: string, value: unknown) => void>(),
  routeRegion:     vi.fn<() => readonly string[] | undefined>(),
}))

vi.mock('#imports', async () => {
  const { shallowRef } = await import('vue')
  return {
    $fetch:         vi.fn(),
    definePageMeta: vi.fn(),
    useHead:        vi.fn(),
    useRoute:       () => ({ params: { id: '01a162e1-5b04-708d-b034-8f69ae651789' }, query: { region: routeRegion() } }),
    useRouter:      () => ({ replace: vi.fn() }),
    navigateTo:     vi.fn(),
    useState:       (key: string, init: () => unknown) => {
      const value = init()
      recordSsrState(key, value)
      return shallowRef(value)
    },
    // Nuxt が SSR rendering 時に公開する取得済み data / error の snapshot fixture。
    // asyncData の取得・dedupe は Page integration / 実ブラウザで別に検証する。
    useAsyncData: () => {
      const data = readSsrData()
      const status = readSsrStatus() ?? (data ? 'success' : 'error')
      return {
        data:    shallowRef(data),
        error:   shallowRef(status === 'error'
            ? readSsrError() ?? new Error('private SSR failure')
            : undefined),
        status:  shallowRef(status),
        pending: shallowRef(status === 'pending'),
        clear:   vi.fn(),
        execute: vi.fn(),
        refresh: vi.fn(),
      }
    },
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

afterEach(() => {
  readSsrError.mockReset()
})

/** SSR HTMLのうち実際にrole=alertを持つInline領域だけを検査する。 */
function inlineAlerts(html: string): readonly string[] {
  return Array.from(
      html.matchAll(/<[^>]+\brole="alert"[^>]*>([\s\S]*?)<\/(?:div|p|span)>/gu),
      match => match[1] ?? '',
  )
}

describe('TravelPlanner の Query failure SSR', () => {
  it.each([
    ['Home', HomePage], ['List', ListPage], ['Place', PlacePage],
    ['Detail', DetailPage], ['Edit', EditPage], ['Create', CreatePage],
  ] as const)('%s は Inline の取得不能状態を SSR で描画し、Toast は送信しない', async (_label, component) => {
    const toast: Toast = { success: vi.fn(), error: vi.fn() }
    const app = createSSRApp(component)
    Toast.register(app, toast)
    registerTravelPlanRepository(
        app,
        {},
        {
          list: vi.fn(), create: vi.fn(), find: vi.fn(), rename: vi.fn(), update: vi.fn(),
        }
    )
    registerPlaceRepository(
        app,
        {},
        { list: vi.fn() }
    )
    registerTravelPlanVisitRepository(
        app,
        {},
        { list: vi.fn(), add: vi.fn(), remove: vi.fn() }
    )
    const html = await renderToString(app)
    const alerts = inlineAlerts(html)
    expect(alerts.length).toBeGreaterThan(0)
    // SSRの素のErrorは旧来の固定文言ではなく、安全なGeneric UI Errorに投影する。
    expect(alerts.join(' ')).toContain('予期しないエラーが発生しました。')
    expect(alerts.join(' ')).not.toContain('private SSR failure')
    expect(html).not.toContain('private SSR failure')
    if (component === HomePage) {
      expect(html).toMatch(/<div\b[^>]*class="home-journey__result-status"[^>]*role="status"[^>]*><\/div>/)
    }
    expect(toast.error).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it.each(['direct', 'normalized'] as const)(
      'SSRに%sなUseCaseErrorを渡すとbrowser-safe文言だけを表示する',
      async (kind) => {
        const original = new Error('private repository diagnostic')
        const useCaseError = TravelPlanListUseCaseError.from(original)
        const error = kind === 'direct'
            ? useCaseError
            : Object.assign(new Error('private normalized Error'), {
              data: UseCaseErrorPayload.from(useCaseError),
            })
        readSsrError.mockReturnValue(error)

        const toast: Toast = { success: vi.fn(), error: vi.fn() }
        const app = createSSRApp(HomePage)
        Toast.register(app, toast)
        registerTravelPlanRepository(app, {}, {
          list: vi.fn(), create: vi.fn(), find: vi.fn(), rename: vi.fn(), update: vi.fn(),
        })

        const html = await renderToString(app)
        const alerts = inlineAlerts(html)
        expect(alerts.length).toBeGreaterThan(0)
        expect(alerts.join(' ')).toContain(useCaseError.userMessage)
        expect(alerts.join(' ')).not.toContain('予期しないエラーが発生しました。')
        expect(alerts.join(' ')).not.toContain('private repository diagnostic')
        expect(html).not.toContain('private repository diagnostic')
        expect(html).not.toContain('private normalized Error')
        expect(toast.error).not.toHaveBeenCalled()
        expect(toast.success).not.toHaveBeenCalled()
      },
  )
})

it('Create の SSR は URL 選択順に地域とタイトルの初期値を描画する', async () => {
  routeRegion.mockReturnValueOnce(['chugoku', 'invalid-region', 'kansai', 'chugoku'])
  readSsrData.mockReturnValueOnce([])
  const app = createSSRApp(CreatePage)
  registerTravelPlanRepository(app, {}, {
    list: vi.fn(), create: vi.fn(), find: vi.fn(), rename: vi.fn(), update: vi.fn(),
  })
  registerPlaceRepository(app, {}, { list: vi.fn() })

  const html = await renderToString(app)
  expect(html).toContain('value="中国・関西への旅"')
  expect(html).toContain('aria-label="中国を行き先から削除"')
  expect(html).toContain('aria-label="関西を行き先から削除"')
  expect(html).not.toContain('invalid-region')
})

describe('Home の Query success SSR', () => {
  afterEach(() => {
    vi.useRealTimers()
    recordSsrState.mockClear()
  })

  it.each([
    { time: '2026-11-01T14:59:59Z', today: '2026-11-01', first: '11月1日のプラン', third: '11月2日のプラン' },
    { time: '2026-11-01T15:00:00Z', today: '2026-11-02', first: '11月2日のプラン', third: '11月4日のプラン' },
  ])('SSR が $time の日本時間の暦日を公開し、終了日が近い旅行中のプランを優先する', async ({ time, today, first, third }) => {
    vi.setSystemTime(new Date(time))
    const ongoing = '10月30日からのプラン'
    const records = [
      [ongoing, '2026-10-30', '2026-11-03'],
      ['11月1日のプラン', '2026-11-01', '2026-11-01'],
      ['11月2日のプラン', '2026-11-02', '2026-11-02'],
      ['11月4日のプラン', '2026-11-04', '2026-11-04'],
    ] as const
    const plans = records.map(([title, startDate, endDate], index) => TravelPlan.create({
      id:          TravelPlanId.parse(`01a162e1-5b04-708d-b034-8f69ae65178${index}`),
      title:       TravelPlanTitle.parse(title),
      destinationRegionIds: [RegionId.Kansai],
      startDate,
      endDate,
      highlights:  [],
      visits:      [],
    }))
    readSsrData.mockReturnValueOnce(plans)

    const app = createSSRApp(HomePage)
    registerTravelPlanRepository(app, {}, {
      list: vi.fn(), create: vi.fn(), find: vi.fn(), rename: vi.fn(), update: vi.fn(),
    })

    const html = await renderToString(app)
    expect(recordSsrState).toHaveBeenCalledWith('ui:today:tokyo', today)
    expect(recordSsrState).toHaveBeenCalledWith('travel-plan:start-form', { destinationRegionIds: [] })
    const destinationInput = html.match(/<input\b[^>]*\bid="home-destination"[^>]*>/)?.[0]
    expect(destinationInput).toMatch(/\svalue(?:="")?(?=\s|>)/)
    expect(destinationInput).toContain('aria-expanded="false"')
    expect(html).toMatch(/<label\b[^>]*for="home-destination"[^>]*>次の旅はどこへ？<\/label>/)
    expect(html).toContain('旅の輪郭を、')
    expect(html).toContain('ゆっくり描く。')
    expect(html).toContain('新しい旅をはじめる')
    expect(html.match(/<button\b[^>]*disabled[^>]*>[\s\S]*?<\/button>/g)?.some(button => button.includes('計画を始める'))).toBe(true)
    expect(html).not.toContain('role="listbox"')
    expect(html).not.toContain('を行き先から削除')
    expect(html).not.toContain('プランを作成')
    expect(html).toMatch(/<div\b[^>]*class="home-journey__result-status"[^>]*role="status"[^>]*>予定期間中または出発前の旅行プランを 3 件表示しました。<\/div>/)
    const shown = [first, ongoing, third]
    for (const [title] of records) {
      expect(html.includes(title)).toBe(shown.includes(title))
    }
    expect(html.indexOf(first)).toBeLessThan(html.indexOf(ongoing))
    expect(html.indexOf(ongoing)).toBeLessThan(html.indexOf(third))
    expect(html).not.toContain('旅行プランを読み込み中')
  })
})

describe('Place 一覧の Empty / Pending / Error SSR', () => {
  const places: readonly Place[] = [
    { id: PlaceId.parse('01a16700-0000-7000-8000-000000000001'), name: '清水寺', locality: '京都市東山区', regionId: RegionId.Kansai },
    { id: PlaceId.parse('01a16700-0000-7000-8000-000000000002'), name: '伏見稲荷大社', locality: '京都市伏見区', regionId: RegionId.Kansai },
  ]

  it.each([
    { status: 'success', data: [], empty: true },
    { status: 'success', data: places, empty: false },
    { status: 'pending', data: undefined, empty: false },
    { status: 'error', data: undefined, empty: false },
  ] as const)('$status / $empty の snapshot から成功0件だけを Empty として描画する', async ({ status, data, empty }) => {
    readSsrData.mockReturnValueOnce(data)
    readSsrStatus.mockReturnValueOnce(status)
    const toast: Toast = { success: vi.fn(), error: vi.fn() }
    const app = createSSRApp(PlacePage)
    Toast.register(app, toast)
    registerPlaceRepository(app, {}, { list: vi.fn() })

    const html = await renderToString(app)
    expect(html.includes('表示できる場所はありません')).toBe(empty)
    expect(html.includes('右上の更新ボタンで一覧を再確認できます。')).toBe(empty)
    expect(html.includes('ヘッダーの「旅行プラン一覧」から旅行の計画を続けられます。')).toBe(empty)
    expect(html).not.toMatch(/<a\b/)
    expect(html).toContain('aria-label="場所の一覧を更新"')
    expect(html.includes('role="alert"')).toBe(status === 'error')
    expect(html).not.toContain('private SSR failure')
    for (const place of places) {
      expect(html.includes(place.name)).toBe(data === places)
    }
    expect(toast.error).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })
})


describe('LoadingOverlay の初期 SSR', () => {
  it.each([true, false])('active=%s の初期HTMLと操作解除slotが一致する', async (active) => {
    const app = createSSRApp(defineComponent({
      setup: () => () => h(LoadingOverlay, { active, fullScreen: true }, {
        default: (slot: { readonly interactionReleased: boolean, readonly ownsReleasedModalFocus: () => boolean }) =>
              h('button', {
                'data-released':        String(slot.interactionReleased),
                'data-own-modal-focus': String(slot.ownsReleasedModalFocus()),
              }, '対象ボタン'),
      }),
    }))
    const html = await renderToString(app)
    expect(html).toContain(`data-released="${String(!active)}"`)
    expect(html.includes(' inert')).toBe(active)
    expect(html).toContain('data-own-modal-focus="false"')
  })
})
