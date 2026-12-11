import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
// @vitest-environment happy-dom
import { navigateTo, useAsyncData, useRoute, useRouter, useState } from '#imports'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { App, Component, ComputedRef, Ref, ShallowRef } from 'vue'
import { createMemoryHistory, createRouter, RouterView, useRoute as useVueRoute, useRouter as useVueRouter } from 'vue-router'
import type { LocationQuery, Router } from 'vue-router'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TrackingEvent } from '~/contexts/Analytics/kernel/Tracking/TrackingEvent'
import { registerTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { PlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/domain/repositories/PlaceRepository'
import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import type { TravelPlanVisit } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'
import type { TravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanVisitRepository'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'
import { TravelPlanVisitRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanVisitRepositoryError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { useTravelPlanStartFormState } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/states/useTravelPlanStartFormState'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { Loggers } from '~/support/Logging/Loggers'
import chichuArtMuseum from '~/ui/assets/illustrations/chichu-art-museum.svg'
import fushimiInari from '~/ui/assets/illustrations/fushimi-inari.svg'
import journeyLandscape from '~/ui/assets/illustrations/journey-landscape.svg'
import kiyomizuDera from '~/ui/assets/illustrations/kiyomizu-dera.svg'
import DestinationRegionPicker from '~/ui/widgets/DestinationRegionPicker/DestinationRegionPicker.vue'
import { RegionPickerLayout } from '~/ui/widgets/DestinationRegionPicker/RegionPickerLayout'
import TravelPlanListCard from '~/ui/components/TravelPlanListCard.vue'
import TravelPlanVisitInput from '~/ui/components/TravelPlanVisitInput.vue'
import TravelPlanVisits from '~/ui/components/TravelPlanVisits.vue'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import HomePage from '~/ui/pages/index.vue'
import ListPage from '~/ui/pages/travel-plans/index.vue'
import CreatePage from '~/ui/pages/travel-plans/new.vue'
import DetailPage from '~/ui/pages/travel-plans/[id]/index.vue'
import EditPage from '~/ui/pages/travel-plans/[id]/edit.vue'
import PlacePage from '~/ui/pages/places/index.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'
import { RouteName } from '~/ui/support/navigation/RouteName'

interface TestAsyncDataState {

  readonly data: ShallowRef<unknown>

  readonly error: ShallowRef<Error | undefined>

  readonly status: ShallowRef<'idle' | 'pending' | 'success' | 'error'>

  readonly pending: ComputedRef<boolean>

  clear(): void

  execute(): Promise<void>

  refresh(): Promise<void>
}

const { nuxtApp, queries, readHydratedState, route } = vi.hoisted(() => ({
  nuxtApp:           { isHydrating: false },
  queries:           new Map<string, TestAsyncDataState>(),
  readHydratedState: vi.fn<(key: string) => unknown>(),
  route:             { params: { id: '01a162e1-5b04-708d-b034-8f69ae651789' }, query: {} as LocationQuery },
}))

// 同じ Nuxt app 内の Query cache を代替する。same key は failure / data を含む state を再利用する。
// Nuxt の dedupe: cancel と同じく、最新 request だけが state を確定する。
// HTTP abort / payload hydration / scope 破棄時の cache purge は再現しない。
// SPA 再訪・SSR / hydration の freshness は production build の実ブラウザで別途検証する。
vi.mock('#imports', async () => {
  const { computed, ref, shallowRef } = await import('vue')

  return {
    $fetch:         vi.fn(),
    useHead:        vi.fn(),
    definePageMeta: vi.fn(),
    navigateTo:     vi.fn(async () => undefined),
    useRoute:       vi.fn(() => route),
    useRouter:      vi.fn(() => ({ replace: vi.fn() })),
    useNuxtApp:     () => nuxtApp,
    useState:       vi.fn((key: string, init: () => unknown) => {
      const state = sharedState.get(key)
      if (state) {
        return state
      }
      const created = ref(readHydratedState(key) ?? init())
      sharedState.set(key, created)
      return created
    }),
    useAsyncData:   vi.fn((
        key: string,
        handler: () => Promise<unknown>,
        options: { immediate?: boolean },
    ) => {
      const existing = queries.get(key)
      if (existing !== undefined) {
        return existing
      }

      const data = shallowRef<unknown>()
      const error = shallowRef<Error>()
      const status = shallowRef<TestAsyncDataState['status']['value']>('idle')
      let currentRequest: Promise<void> | undefined
      const execute = (): Promise<void> => {
        status.value = 'pending'
        const request = handler()
            .then((result) => {
              if (currentRequest !== request) return
              data.value = result
              error.value = undefined
              status.value = 'success'
            })
            .catch((thrown) => {
              if (currentRequest !== request) return
              error.value = thrown as Error
              data.value = undefined
              status.value = 'error'
            })
            .finally(() => {
              if (currentRequest === request) currentRequest = undefined
            })
        currentRequest = request
        return request
      }
      const state: TestAsyncDataState = {
        clear() {
          currentRequest = undefined
          data.value = undefined
          error.value = undefined
          status.value = 'idle'
        },
        data,
        error,
        execute,
        pending: computed(() => status.value === 'pending'),
        refresh: execute,
        status,
      }
      queries.set(key, state)

      if (options.immediate) {
        queueMicrotask(() => { void execute() })
      }

      return state
    }),
  }
})

let stored: TravelPlan
let repository: TravelPlanRepository
let placeRepository: PlaceRepository
let visitRepository: TravelPlanVisitRepository
let storedVisits: Map<string, TravelPlanVisit[]>
const places: readonly Place[] = [
  { id: PlaceId.parse('01a16700-0000-7000-8000-000000000001'), name: '清水寺', locality: '京都市東山区', regionId: RegionId.Kansai },
  { id: PlaceId.parse('01a16700-0000-7000-8000-000000000002'), name: '伏見稲荷大社', locality: '京都市伏見区', regionId: RegionId.Kansai },
]
const pages: VueWrapper[] = []
const focusHosts: HTMLElement[] = []
// 1つの Nuxt App の key identity を模擬する。実際の SSR / Hydration は別途検証する。
const sharedState = new Map<string, Ref<unknown>>()
const notifications: Toast = { success: vi.fn(), error: vi.fn() }
const recordTracking = vi.fn<() => void | Promise<void>>()

beforeEach(() => {
  vi.clearAllMocks()
  recordTracking.mockReset()
  vi.spyOn(Loggers, 'error').mockImplementation(() => undefined)
  vi.spyOn(Loggers, 'debug').mockImplementation(() => undefined)
  queries.clear()
  sharedState.clear()
  route.params.id = '01a162e1-5b04-708d-b034-8f69ae651789'
  route.query = {}
  stored = TravelPlan.create({
    destinationRegionIds: [RegionId.Kansai],
    endDate:     '2026-11-03',
    highlights:  ['景色を楽しむ'],
    visits:      [],
    id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
    startDate:   '2026-11-01',
    title:       TravelPlanTitle.parse('初期のプラン'),
  })
  repository = {
    list:   vi.fn(async () => [TravelPlan.create(stored)]),
    create: vi.fn(async (content, placeIds) => TravelPlan.create({
      ...stored,
      ...content,
      visits: placeIds.map(placeId => ({ id: TravelPlanVisitId.parse(placeId), travelPlanId: stored.id, placeId }))
    })),
    find:   vi.fn(async id => TravelPlan.createWithPlaces({
      ...stored,
      id,
      visits: (storedVisits.get(id) ?? []).map(visit => ({
        ...visit,
        place: places.find(place => place.id === visit.placeId)!,
      })),
    })),
    rename: vi.fn(),
    update: vi.fn(async (
        _id,
        content,
        inputs
    ) => {
      const visits = inputs.map(input => ({ id: input.id ?? TravelPlanVisitId.parse(input.placeId), travelPlanId: stored.id, placeId: input.placeId }))
      storedVisits.set(stored.id, visits)
      stored = TravelPlan.create({ ...content, id: stored.id, visits })
      return TravelPlan.create(stored)
    }),
  }
  storedVisits = new Map()
  placeRepository = { list: vi.fn(async () => places) }
  visitRepository = {
    remove: vi.fn(async (planId, visitId) => {
      storedVisits.set(planId, (storedVisits.get(planId) ?? []).filter(visit => visit.id !== visitId))
    }),
    list:   vi.fn(async planId => [...(storedVisits.get(planId) ?? [])]),
    add:    vi.fn(async (travelPlanId, placeId) => {
      const visit = { id: TravelPlanVisitId.parse(placeId), travelPlanId, placeId }
      storedVisits.set(travelPlanId, [...(storedVisits.get(travelPlanId) ?? []), visit])
      return visit
    }),
  }
})

afterEach(() => {
  for (const page of pages.splice(0)) {
    if (page.exists()) {
      page.unmount()
    }
  }
  for (const host of focusHosts.splice(0)) {
    host.remove()
  }
  queries.clear()
  vi.restoreAllMocks()
})

function mountPage(page: Component, router?: Router): VueWrapper {

  const wrapper = mount(page, {
    global: {
      plugins: [{
        install(app: App) {
          Toast.register(app, notifications)
          registerTracking(app, { record: recordTracking })
          registerTravelPlanRepository(
              app,
              {},
              repository,
          )
          registerPlaceRepository(
              app,
              {},
              placeRepository,
          )
          registerTravelPlanVisitRepository(
              app,
              {},
              visitRepository,
          )
        },
      }, ...(router ? [router] : [])],
      stubs:   router ? {} : { RouterLink: RouterLinkStub },
    },
  })
  pages.push(wrapper)
  return wrapper
}

function mountFocusPage(component: Component, router?: Router): VueWrapper {

  const page = mountPage(component, router)
  const host = document.createElement('div')
  document.body.append(host)
  host.append(page.element)
  focusHosts.push(host)
  return page
}

function focusAndKeyboardClick(button: HTMLButtonElement): void {
  button.focus()
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
}

function findButton(page: VueWrapper, label: string) {

  const button = page.findAll<HTMLButtonElement>('button')
      .find(candidate => (candidate.attributes('aria-label') ?? candidate.text()) === label)
  expect(button, `Button: ${label}`).toBeDefined()
  return button!
}

/** Popupを開き、Inputが所有するlistboxのoptionから確定する。 */
async function chooseRegion(page: VueWrapper, label: string): Promise<void> {
  const picker = page.getComponent(DestinationRegionPicker)
  await picker.get('input[role="combobox"]').trigger('focus')
  const option = picker.findAll('[role="option"]').find(candidate => candidate.text() === label)
  expect(option, `Region option: ${label}`).toBeDefined()
  await option!.trigger('click')
}

function lastErrorMessage(): string {
  const error = vi.mocked(notifications.error).mock.lastCall?.[0]
  expect(error).toBeDefined()
  return error!.userMessage
}

describe('操作可否と handler guard', () => {
  it.each([
    ['Edit', EditPage], ['Create', CreatePage],
  ] as const)('%s の通常表示では不要な常設 refresh / retry を提供しない', async (_label, component) => {
    const page = mountPage(component)
    await flushPromises()
    expect(page.find('.refresh-button').exists()).toBe(false)
    expect(page.findAll('button').some(button => /もう一度|最新の状態|一覧を更新|訪問予定を更新/.test(button.text()))).toBe(false)
  })

  it.each([
    ['Plan 一覧', ListPage, '旅行プラン一覧を更新', '旅行プランの一覧取得に失敗しました。'],
    ['Place 一覧', PlacePage, '場所の一覧を更新', '場所の一覧を読み込めませんでした。少し時間をおいてお試しください。'],
    ['Detail', DetailPage, '旅行プランを更新', '旅行プランの読み込みに失敗しました。'],
  ] as const)('%s は手動更新を一つ提供し、DOM 更新前の連打でも一度だけ取得する', async (
      _label,
      component,
      label,
      expectedMessage
  ) => {
    const page = mountPage(component)
    await flushPromises()
    const operation = component === ListPage ? repository.list
        : component === PlacePage ? placeRepository.list
            : repository.find
    const refresh = Promise.withResolvers<never>()
    vi.mocked(operation).mockImplementationOnce(() => refresh.promise)
    expect(page.findAll('.refresh-button')).toHaveLength(1)
    const button = findButton(page, label)

    button.element.click()
    expect(button.element.disabled).toBe(false)
    button.element.click()
    expect(operation).toHaveBeenCalledTimes(2)
    await flushPromises()
    expect(button.element.disabled).toBe(true)
    expect(button.attributes('aria-busy')).toBe('true')

    refresh.reject(new Error('private manual refresh failure'))
    await flushPromises()
    expect(button.element.disabled).toBe(false)
    const alert = page.get('[role="alert"]')
    expect(alert.text()).toContain(expectedMessage)
    expect(alert.text()).not.toContain('private manual refresh failure')
    expect(notifications.error).toHaveBeenCalledOnce()
    expect(lastErrorMessage()).not.toContain('private manual refresh failure')
  })

  it.each([['Create', CreatePage], ['Edit', EditPage]] as const)('%s の保存は失敗した invocation ごとに一件ずつ Error Toast を通知する', async (_label, component) => {
    const operation = component === CreatePage ? repository.create : repository.update
    vi.mocked(operation).mockRejectedValue(new Error('private repeated save failure'))
    const page = mountPage(component)
    await flushPromises()
    if (component === CreatePage) await fillCreate(page)
    const form = component === CreatePage ? '.create-form' : '.edit-form'
    await page.get(form).trigger('submit')
    await flushPromises()
    await page.get(form).trigger('submit')
    await flushPromises()
    expect(notifications.error).toHaveBeenCalledTimes(2)
    expect(notifications.success).not.toHaveBeenCalled()
    expect(lastErrorMessage()).not.toContain('private repeated save failure')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>(component === CreatePage ? '#create-plan-title' : '#edit-plan-title').element.value)
        .toBe(component === CreatePage ? '新しい旅' : '初期のプラン')
  })

  it.each([
    ['Plan 一覧', ListPage, '旅行プラン一覧を更新'],
    ['Place 一覧', PlacePage, '場所の一覧を更新'],
    ['Detail', DetailPage, '旅行プランを更新'],
  ] as const)('%s は初回失敗の Retry を DOM 更新前に連打しても一度だけ再取得する', async (
      _label,
      component,
      label
  ) => {
    const initialFailure = new Error('private initial failure')
    if (component === ListPage) vi.mocked(repository.list).mockRejectedValueOnce(initialFailure)
    else if (component === PlacePage) vi.mocked(placeRepository.list).mockRejectedValueOnce(initialFailure)
    else vi.mocked(repository.find).mockRejectedValueOnce(initialFailure)
    const page = mountPage(component)
    await flushPromises()
    const retry = Promise.withResolvers<void>()
    if (component === ListPage) {
      vi.mocked(repository.list).mockImplementationOnce(async () => {
        await retry.promise
        return [stored]
      })
    }
    else if (component === PlacePage) {
      vi.mocked(placeRepository.list).mockImplementationOnce(async () => {
        await retry.promise
        return places
      })
    }
    else {
      vi.mocked(repository.find).mockImplementationOnce(async () => {
        await retry.promise
        return stored
      })
    }
    const operation = component === ListPage ? repository.list
        : component === PlacePage ? placeRepository.list
            : repository.find
    const button = findButton(page, label)

    // 同一 tick 内なので、二回目の click 時点でも DOM の disabled はまだ false。
    button.element.click()
    expect(button.element.disabled).toBe(false)
    button.element.click()
    expect(operation).toHaveBeenCalledTimes(2)
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)

    retry.resolve()
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(notifications.error).toHaveBeenCalledOnce()
  })

  it('Edit は Plan / Place の両方が失敗していても Place 単独の Retry を許し、入力は停止する', async () => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private plan failure'))
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private places failure'))
    const page = mountPage(EditPage)
    await flushPromises()
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    const button = findButton(page, '場所をもう一度読み込む')
    expect(button.element.disabled).toBe(false)
    await button.trigger('click')
    await flushPromises()
    expect(placeRepository.list).toHaveBeenCalledTimes(2)
    expect(repository.find).toHaveBeenCalledOnce()
    expect(page.find('#visit-place').exists()).toBe(false)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
  })
})

describe('Home', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-11-01T14:59:59Z'))
    nuxtApp.isHydrating = false
  })

  afterEach(() => {
    vi.useRealTimers()
    readHydratedState.mockReset()
  })

  it('期間中を帰着日順・同じ帰着日は取得順で優先し、一覧は全件を表示する', async () => {
    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const ended = TravelPlan.create({
      ...stored,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651788'),
      startDate: '2026-10-30',
      endDate:   '2026-11-01',
    })
    const tiedEarlier = TravelPlan.create({
      ...stored,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651792'),
      title:     TravelPlanTitle.parse('同じ終了日で取得順が先のプラン'),
      startDate: '2026-10-30',
    })
    const tiedLater = TravelPlan.create({
      ...stored,
      title:     TravelPlanTitle.parse('同じ終了日で取得順が後のプラン'),
      startDate: '2026-10-31',
    })
    const endingToday = TravelPlan.create({
      ...stored,
      id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790'),
      title:       TravelPlanTitle.parse('今日で終わるプラン'),
      endDate:     '2026-11-02',
      destinationRegionIds: [RegionId.Kansai, RegionId.Chugoku],
    })
    const upcoming = TravelPlan.create({
      ...stored,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651791'),
      title:     TravelPlanTitle.parse('明日のプラン'),
      startDate: '2026-11-03',
    })
    const plans = [ended, tiedEarlier, tiedLater, endingToday, upcoming]
    vi.mocked(repository.list).mockResolvedValue(plans)

    const home = mountPage(HomePage)
    const list = mountPage(ListPage)
    await flushPromises()

    expect(home.findAllComponents(TravelPlanListCard).map(card => card.props('plan'))).toEqual([endingToday, tiedEarlier, tiedLater])
    expect(list.findAllComponents(TravelPlanListCard).map(card => card.props('plan'))).toEqual(plans)
    const firstCard = home.getComponent(TravelPlanListCard)
    expect(firstCard.getComponent(RouterLinkStub).props('to')).toEqual({
      name:   RouteName.TravelPlanDetail,
      params: { id: endingToday.id },
    })
    expect(firstCard.findAll('time').map(date => date.attributes('datetime'))).toEqual([endingToday.startDate, endingToday.endDate])
    expect(firstCard.text()).toContain('関西・中国')
    expect(firstCard.text()).toContain('プランを開く')
    expect(firstCard.text()).toContain('›')
    expect(firstCard.text()).toContain('期間中')
    expect(firstCard.get('img').attributes('src')).toBe(journeyLandscape)
    expect(repository.list).toHaveBeenCalledTimes(2)
    expect(repository.find).not.toHaveBeenCalled()
    expect(useAsyncData).toHaveBeenCalledWith('travel-plan:home-preview', expect.any(Function), {
      deep:      false,
      immediate: true,
      lazy:      true,
      server:    true,
    })
  })

  it('今日からのプランも期間中に含め、最大3件を開始日・同日の ID の取得順で選ぶ', async () => {
    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const startingToday = TravelPlan.create({ ...stored, startDate: '2026-11-02' })
    const nextDate = TravelPlan.create({
      ...stored,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651791'),
      startDate: '2026-11-03',
      endDate:   '2026-11-05',
    })
    const nextDateHigherId = TravelPlan.create({
      ...nextDate,
      id:      TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651792'),
      endDate: '2026-11-03',
    })
    const laterDate = TravelPlan.create({
      ...nextDate,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790'),
      startDate: '2026-11-04',
      endDate:   '2026-11-04',
    })
    vi.mocked(repository.list).mockResolvedValueOnce([startingToday, nextDate, nextDateHigherId, laterDate])

    const home = mountPage(HomePage)
    await flushPromises()

    expect(home.findAllComponents(TravelPlanListCard).map(card => card.props('plan'))).toEqual([startingToday, nextDate, nextDateHigherId])
  })

  it('帰着日未定は出発日が過去・当日・未来でも対象にし、期間中は確定日を優先する', async () => {
    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const openPastDeparture = TravelPlan.create({ ...stored, endDate: undefined, startDate: '2026-10-01' })
    const openToday = TravelPlan.create({
      ...stored,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790'),
      endDate:   undefined,
      startDate: '2026-11-02',
    })
    const openUpcoming = TravelPlan.create({
      ...openToday,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651791'),
      startDate: '2026-11-03',
    })
    const confirmed = TravelPlan.create({ ...stored, id: TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651792') })
    vi.mocked(repository.list).mockResolvedValueOnce([openPastDeparture, openToday, confirmed, openUpcoming])

    const home = mountPage(HomePage)
    await flushPromises()
    const cards = home.findAllComponents(TravelPlanListCard)
    expect(cards.map(card => card.props('plan'))).toEqual([confirmed, openPastDeparture, openToday])
    const openCard = cards[1]!
    expect(openCard.get('.status-pill').text()).toBe('期間中')
    expect(openCard.get('.plan-card__dates').text()).toContain('未定')
    expect(openCard.findAll('time').map(date => date.attributes('datetime'))).toEqual([openPastDeparture.startDate])

    const plans = queries.get('travel-plan:home-preview')!
    plans.data.value = [openPastDeparture, openToday, openUpcoming]
    await flushPromises()
    const updatedCards = home.findAllComponents(TravelPlanListCard)
    expect(updatedCards.map(card => card.props('plan'))).toEqual([openPastDeparture, openToday, openUpcoming])
    expect(updatedCards.map(card => card.get('.status-pill').text())).toEqual(['期間中', '期間中', '今後'])
  })

  it('SSR の暦日を hydration から受け取り、mount 後と SPA 再訪は現在の日本時間で分類する', async () => {
    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const lastDay = TravelPlan.create({ ...stored, endDate: '2026-11-01' })
    vi.mocked(repository.list).mockResolvedValueOnce([lastDay])
    nuxtApp.isHydrating = true
    readHydratedState.mockReturnValueOnce('2026-11-01')

    const hydrated = mountPage(HomePage)
    await flushPromises()
    expect(readHydratedState.mock.calls).toEqual([['ui:today:tokyo'], ['travel-plan:start-form']])
    expect(hydrated.findComponent(TravelPlanListCard).exists()).toBe(false)
    expect(hydrated.get('.home-journey__result-status').text()).toBe('予定期間中または出発前の旅行プランはありません。')

    nuxtApp.isHydrating = false
    const revisited = mountPage(HomePage)
    await flushPromises()
    expect(useState).toHaveBeenCalledTimes(3)
    expect(readHydratedState).toHaveBeenCalledTimes(2)
    expect(revisited.findComponent(TravelPlanListCard).exists()).toBe(false)
    expect(revisited.get('.home-journey__result-status').text()).toBe('予定期間中または出発前の旅行プランはありません。')
    expect(revisited.findAllComponents(RouterLinkStub).map(link => link.props('to'))).toEqual([
      { name: RouteName.TravelPlanList },
    ])
  })

  it('対象のプランが1件だけなら、終了済みプランで補わず1件を表示する', async () => {
    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const ended = TravelPlan.create({ ...stored, endDate: '2026-11-01' })
    const upcoming = TravelPlan.create({
      ...stored,
      id:        TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790'),
      startDate: '2026-11-03',
    })
    const request = Promise.withResolvers<readonly TravelPlan[]>()
    vi.mocked(repository.list).mockReturnValueOnce(request.promise)

    const home = mountPage(HomePage)
    const result = home.get('.home-journey__result-status')
    expect(result.text()).toBe('')
    await flushPromises()
    expect(home.get('.home-journey__preview .loading-overlay__local').text()).toBe(LoadingLabel.TravelPlanFetch)
    expect(home.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('')

    request.resolve([ended, upcoming])
    await flushPromises()

    expect(home.findAllComponents(TravelPlanListCard).map(card => card.props('plan'))).toEqual([upcoming])
    expect(home.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('予定期間中または出発前の旅行プランを 1 件表示しました。')
    expect(home.find('.home-journey__status').exists()).toBe(false)
  })

  it.each([
    { type: '空', message: '旅行プランはまだありません。' },
    { type: '対象なし', message: '予定期間中または出発前の旅行プランはありません。' },
  ])('プレビューの取得中と$typeの結果で Live Region と独立した導線を維持する', async ({ type, message }) => {
    const request = Promise.withResolvers<readonly TravelPlan[]>()
    vi.mocked(repository.list).mockReturnValueOnce(request.promise)
    const page = mountPage(HomePage)
    const result = page.get('.home-journey__result-status')

    const loading = () => page.get('.home-journey__preview .loading-overlay__local')
    expect(loading().text()).toBe(LoadingLabel.TravelPlanFetch)
    expect(result.attributes('role')).toBe('status')
    expect(result.attributes('aria-atomic')).toBe('true')
    expect(result.text()).toBe('')

    await flushPromises()
    const routes = () => page.findAllComponents(RouterLinkStub).map(link => link.props('to'))
    expect(routes()).toEqual([
      { name: RouteName.TravelPlanList },
    ])
    expect(page.get('#home-destination').element.closest('[inert]')).toBeNull()
    expect(page.get('#home-destination-start').element.closest('[inert]')).toBeNull()
    expect(page.get('.home-journey__link--all').element.closest('[inert]')).toBeNull()
    expect(page.get('#continue-journey-title').element.closest('[inert]')).toBeNull()
    expect(page.get('.home-journey__preview .loading-overlay__content').attributes('inert')).toBeDefined()
    expect(result.element.closest('[inert], [aria-busy], .home-journey__preview')).toBeNull()
    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(loading().text()).toBe(LoadingLabel.TravelPlanFetch)
    expect(page.find('dialog[open], .loading-overlay__below-header').exists()).toBe(false)
    expect(page.text()).not.toContain(message)

    const plans = type === '空'
        ? []
        : [TravelPlan.create({ ...stored, startDate: '2026-10-30', endDate: '2026-10-31' })]
    request.resolve(plans)
    await flushPromises()
    expect(page.find('.loading-overlay__local').exists()).toBe(false)
    expect(page.get('.home-journey__preview .loading-overlay__content').attributes('inert')).toBeUndefined()
    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe(message)
    const emptyMessage = page.get('.home-journey__preview .loading-overlay__content .home-journey__status')
    expect(emptyMessage.text()).toBe(message)
    expect(emptyMessage.attributes('aria-hidden')).toBe('true')
    expect(routes()).toEqual([
      { name: RouteName.TravelPlanList },
    ])
  })

  it('プレビューを再取得する間も既存カードを保持し、カードの遷移だけを止める', async () => {
    const page = mountPage(HomePage)
    await flushPromises()
    const result = page.get('.home-journey__result-status')
    expect(result.text()).toBe('予定期間中または出発前の旅行プランを 1 件表示しました。')
    const cardLink = page.getComponent(TravelPlanListCard).getComponent(RouterLinkStub).element
    const pending = Promise.withResolvers<readonly TravelPlan[]>()
    vi.mocked(repository.list).mockReturnValueOnce(pending.promise)
    const refresh = queries.get('travel-plan:home-preview')!.refresh()
    await flushPromises()

    expect(page.getComponent(TravelPlanListCard).getComponent(RouterLinkStub).element).toBe(cardLink)
    expect(cardLink.closest('[inert]')).not.toBeNull()
    expect(page.get('.home-journey__link--all').element.closest('[inert]')).toBeNull()
    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('')

    pending.resolve([stored])
    await refresh
    await flushPromises()
    expect(cardLink.closest('[inert]')).toBeNull()
    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('予定期間中または出発前の旅行プランを 1 件表示しました。')
  })

  it('取得失敗を Preview 内で表示し、連続した再試行から一度だけ再取得する', async () => {
    vi.mocked(repository.list).mockRejectedValueOnce(new Error('private Home failure'))
    const page = mountPage(HomePage)
    const result = page.get('.home-journey__result-status')
    expect(result.text()).toBe('')
    await flushPromises()

    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('')
    const alert = page.get('[role="alert"]')
    expect(alert.element.closest('.home-journey__preview .loading-overlay__content')).not.toBeNull()
    expect(alert.text()).toContain('旅行プランの一覧取得に失敗しました。')
    expect(alert.text()).not.toContain('private Home failure')
    expect(notifications.error).toHaveBeenCalledTimes(1)
    expect(page.findAllComponents(RouterLinkStub).map(link => link.props('to'))).toEqual([
      { name: RouteName.TravelPlanList },
    ])

    const request = Promise.withResolvers<readonly TravelPlan[]>()
    vi.mocked(repository.list).mockReturnValueOnce(request.promise)
    const retry = findButton(page, '再試行').element
    retry.click()
    retry.click()
    await flushPromises()
    expect(repository.list).toHaveBeenCalledTimes(2)
    expect(page.get('.home-journey__preview .loading-overlay__local').text()).toBe(LoadingLabel.TravelPlanFetch)
    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('')

    request.resolve([stored])
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.getComponent(TravelPlanListCard).props('plan')).toEqual(stored)
    expect(page.get('.home-journey__result-status').element).toBe(result.element)
    expect(result.text()).toBe('予定期間中または出発前の旅行プランを 1 件表示しました。')
  })
})

describe('TOP から Create への地域選択', () => {
  let router: Router

  beforeEach(async () => {
    router = createRouter({
      history: createMemoryHistory(),
      routes:  [
        { path: '/', name: RouteName.Home, component: HomePage },
        { path: '/travel-plans/new', name: RouteName.TravelPlanCreate, component: CreatePage },
        { path: '/travel-plans', name: RouteName.TravelPlanList, component: ListPage },
        { path: '/travel-plans/:id', name: RouteName.TravelPlanDetail, component: DetailPage },
      ],
    })
    await router.push({ name: RouteName.Home, query: { source: 'test' } })
    vi.mocked(useRoute).mockImplementation(useVueRoute)
    vi.mocked(useRouter).mockImplementation(useVueRouter)
  })

  afterEach(() => {
    vi.mocked(useRoute).mockRestore()
    vi.mocked(useRouter).mockRestore()
  })

  function homeChoices(page: VueWrapper): string[] {
    return page.findAll('button[aria-label$="を行き先から削除"]')
        .map(button => button.attributes('aria-label').replace('を行き先から削除', ''))
  }

  it('元の Hero とカードを表示し、自由入力や IME 変換中の Enter では確定しない', async () => {
    const page = mountFocusPage(RouterView, router)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#home-destination')
    const push = vi.spyOn(router, 'push')

    expect(page.get('h1').text()).toBe('旅の輪郭を、ゆっくり描く。')
    expect(page.get('#new-journey-title').text()).toBe('新しい旅をはじめる')
    expect(input.element.labels?.[0]?.textContent?.trim()).toBe('次の旅はどこへ？')
    expect(page.get<HTMLButtonElement>('#home-destination-start').element.disabled).toBe(true)
    expect(input.element.value).toBe('')
    expect(input.attributes('aria-expanded')).toBe('false')
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(page.find('a[href="/travel-plans/new"]').exists()).toBe(false)
    expect(homeChoices(page)).toEqual([])
    expect(page.text()).not.toContain('選択した地域')

    input.element.focus()
    await flushPromises()
    expect(page.findAll('[role="option"]')).toHaveLength(9)
    for (const term of ['関西', 'かんさい', 'カンサイ', 'kansai']) {
      await input.setValue(term)
      expect(page.get('[role="option"]').text()).toBe('関西')
    }
    await input.trigger('keydown', { key: 'Enter' })
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBe(page.get('[role="option"]').attributes('id'))
    await input.trigger('keydown', { key: 'Enter', isComposing: true })
    await input.setValue('未知の旅先')
    expect(page.find('[role="option"]').exists()).toBe(false)
    expect(page.findAll('[role="status"]').some(status => /一致|見つかりません/.test(status.text()))).toBe(true)
    await input.trigger('keydown', { key: 'Enter' })
    expect(homeChoices(page)).toEqual([])
    expect(page.get<HTMLButtonElement>('#home-destination-start').element.disabled).toBe(true)
    expect(push).not.toHaveBeenCalled()
  })

  it.each(['mouse', 'touch', 'keyboard'] as const)('%s で候補を確定しても Home に留まり、検索に Focus を戻す', async (method) => {
    const page = mountFocusPage(RouterView, router)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#home-destination')
    const push = vi.spyOn(router, 'push')
    input.element.focus()
    await input.setValue('カンサイ')
    const option = page.get('[role="option"]')
    expect(option.text()).toBe('関西')

    if (method === 'keyboard') {
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'Enter' })
    }
    else {
      const pointer = { pointerType: method, pointerId: 1, isPrimary: true, button: 0 }
      await option.trigger('pointerdown', pointer)
      expect(homeChoices(page)).toEqual([])
      if (method === 'touch') {
        input.element.blur()
      }
      await option.trigger('pointerup', pointer)
      expect(homeChoices(page)).toEqual([])
      await option.trigger('click', { detail: 1, button: 0 })
    }
    await flushPromises()

    expect(push).not.toHaveBeenCalled()
    expect(router.currentRoute.value.query).toEqual({ source: 'test' })
    expect(homeChoices(page)).toEqual(['関西'])
    const control = page.get('.home-destination .region-picker__control').element
    expect(control.contains(input.element)).toBe(true)
    const chip = findButton(page, '関西を行き先から削除').element.closest('li')
    expect(chip?.parentElement?.tagName).toBe('UL')
    expect(control.contains(chip)).toBe(true)
    expect(control.contains(page.get('#home-destination-start').element)).toBe(true)
    expect(page.get<HTMLButtonElement>('#home-destination-start').element.disabled).toBe(false)
    expect(input.element.value).toBe('')
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(document.activeElement).toBe(input.element)
  })

  it('CTA が最新の選択順を一度だけ引き継ぎ、Back は Home の Chip を復元する', async () => {
    const page = mountFocusPage(RouterView, router)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#home-destination')
    const push = vi.spyOn(router, 'push')
    input.element.focus()
    await input.setValue('中国')
    await page.get('[role="option"]').trigger('click')
    await flushPromises()

    const replace = vi.spyOn(router, 'replace')
    const navigation = Promise.withResolvers<void>()
    const stopHolding = router.beforeEach(async (to) => {
      if (to.name === RouteName.TravelPlanCreate) {
        await navigation.promise
      }
    })
    await input.setValue('関西')
    await page.get('[role="option"]').trigger('click')
    expect(homeChoices(page)).toEqual(['中国', '関西'])
    const cta = page.get<HTMLButtonElement>('#home-destination-start').element
    expect(cta.disabled).toBe(false)
    try {
      cta.click()
      cta.click()
      expect(push).toHaveBeenCalledTimes(1)
      await flushPromises()
      expect(cta.disabled).toBe(true)
      expect(page.get<HTMLInputElement>('#home-destination').element.disabled).toBe(true)
    }
    finally {
      navigation.resolve()
      stopHolding()
    }
    await flushPromises()

    expect(push).toHaveBeenCalledTimes(1)
    expect(replace).not.toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe(RouteName.TravelPlanCreate)
    expect(router.currentRoute.value.query).toEqual({ region: ['chugoku', 'kansai'] })
    expect(page.get<HTMLInputElement>('#create-plan-title').element.value).toBe('中国・関西への旅')
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Chugoku, RegionId.Kansai])
    expect(repository.create).not.toHaveBeenCalled()

    // Create 内の編集値は Home の開始入力に反映されない。
    await chooseRegion(page, '四国')
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Chugoku, RegionId.Kansai, RegionId.Shikoku])

    router.back()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe(RouteName.Home))
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ source: 'test' })
    expect(homeChoices(page)).toEqual(['中国', '関西'])
    expect(page.get<HTMLInputElement>('#home-destination').element.value).toBe('')
    expect(page.find('[role="listbox"]').exists()).toBe(false)
  })

  it('全件選択と検索0件を区別し、Chip の削除で候補と Focus を復旧する', async () => {
    useTravelPlanStartFormState().value.destinationRegionIds = [...RegionId.all]
    const page = mountFocusPage(RouterView, router)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#home-destination')
    input.element.focus()
    await flushPromises()
    expect(homeChoices(page)).toHaveLength(9)
    expect(page.find('[role="option"]').exists()).toBe(false)
    expect(page.findAll('[role="status"]').some(status => status.text().includes('すべての地域を選択しました'))).toBe(true)

    focusAndKeyboardClick(findButton(page, '北海道を行き先から削除').element)
    await flushPromises()
    expect(document.activeElement).toBe(findButton(page, '東北を行き先から削除').element)
    await input.trigger('click')
    expect(page.findAll('[role="option"]').map(option => option.text())).toEqual(['北海道'])

    for (const label of homeChoices(page)) {
      focusAndKeyboardClick(findButton(page, label + 'を行き先から削除').element)
      await flushPromises()
    }
    expect(homeChoices(page)).toEqual([])
    expect(router.currentRoute.value.query.region).toBeUndefined()
    expect(document.activeElement).toBe(input.element)
    expect(page.get<HTMLButtonElement>('#home-destination-start').element.disabled).toBe(true)
  })

  it('DOM 更新前の連続削除でも開始 Form に最新の選択順を反映し、URL を変更しない', async () => {
    useTravelPlanStartFormState().value.destinationRegionIds = [RegionId.Chugoku, RegionId.Kansai, RegionId.Shikoku]
    const page = mountFocusPage(RouterView, router)
    await flushPromises()

    findButton(page, '中国を行き先から削除').element.click()
    findButton(page, '関西を行き先から削除').element.click()
    await flushPromises()

    expect(homeChoices(page)).toEqual(['四国'])
    expect(router.currentRoute.value.query).toEqual({ source: 'test' })
    expect(useTravelPlanStartFormState().value.destinationRegionIds).toEqual([RegionId.Shikoku])
  })

  it('Home の再訪で開始 Form を保持し、新しい Nuxt App では URL に関係なく初期化する', async () => {
    const first = mountFocusPage(RouterView, router)
    await flushPromises()
    await chooseRegion(first, '関西')
    await router.push({ name: RouteName.TravelPlanList })
    await router.push({ name: RouteName.Home, query: { source: 'test', region: ['hokkaido'] } })
    await flushPromises()
    expect(homeChoices(first)).toEqual(['関西'])

    first.unmount()
    // リロード相当の新しい App identity。Nuxt の実際の request / payload はここでは模擬しない。
    sharedState.clear()
    const reloaded = mountFocusPage(RouterView, router)
    await flushPromises()
    expect(homeChoices(reloaded)).toEqual([])
    expect(reloaded.get<HTMLButtonElement>('#home-destination-start').element.disabled).toBe(true)
  })

  it('遷移が中断された場合は操作を再開でき、開始 Form を失わない', async () => {
    const page = mountFocusPage(RouterView, router)
    await flushPromises()
    await chooseRegion(page, '関西')
    const stop = router.beforeEach(to => to.name === RouteName.TravelPlanCreate ? false : undefined)
    await page.get('#home-destination-start').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe(RouteName.Home)
    expect(homeChoices(page)).toEqual(['関西'])
    expect(page.get<HTMLButtonElement>('#home-destination-start').element.disabled).toBe(false)
    stop()
    await page.get('#home-destination-start').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe(RouteName.TravelPlanCreate)
  })

  it('右クリック・ドラッグ・タッチキャンセルに続く Click では遷移しない', async () => {
    const page = mountFocusPage(RouterView, router)
    await flushPromises()
    const push = vi.spyOn(router, 'push')
    await page.get('#home-destination').trigger('focus')
    const option = page.get('[role="option"]')
    const mouse = { pointerType: 'mouse', pointerId: 1, isPrimary: true }

    await option.trigger('pointerdown', { ...mouse, button: 2 })
    await option.trigger('pointerup', { ...mouse, button: 2 })
    await option.trigger('click', { detail: 1, button: 2 })

    await option.trigger('pointerdown', { ...mouse, button: 0, clientX: 20 })
    await option.trigger('pointermove', { ...mouse, clientX: 50 })
    await option.trigger('pointerup', { ...mouse, button: 0, clientX: 20 })
    await option.trigger('click', { detail: 1, button: 0 })

    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true }
    await option.trigger('pointerdown', { ...touch, button: 0 })
    await option.trigger('pointercancel', touch)
    await option.trigger('click', { detail: 1, button: 0 })

    expect(push).not.toHaveBeenCalled()
    expect(homeChoices(page)).toEqual([])
    expect(router.currentRoute.value.name).toBe(RouteName.Home)
  })
})

describe('Create / Edit の複数地域選択', () => {
  it('keeps suggestions closed initially, exposes up to nine options on focus and filters selected regions', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')

    input.focus()
    await flushPromises()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(page.get('[role="listbox"]').findAll('[role="option"]')).toHaveLength(9)
    await chooseRegion(page, '関西')
    await flushPromises()
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(input)

    await page.get('#create-destination').trigger('click')
    expect(page.get('[role="listbox"]').findAll('[role="option"]')).toHaveLength(8)
    expect(page.get('[role="listbox"]').text()).not.toContain('関西')
  })

  it('matches kanji, hiragana, katakana and region IDs with the existing RegionOption contract', async () => {
    const page = mountPage(CreatePage)
    await flushPromises()
    const input = page.get('#create-destination')
    for (const [term, expected] of [
      ['関西', '関西'],
      ['かんさい', '関西'],
      ['カンサイ', '関西'],
      ['kansai', '関西'],
    ]) {
      await input.setValue(term)
      expect(page.get('[role="listbox"]').findAll('[role="option"]').map(option => option.text())).toEqual([expected])
    }
    await input.setValue('地域不明')
    expect(page.get('[role="listbox"]').findAll('[role="option"]')).toHaveLength(0)
    expect(page.get('[role="status"]').text()).toContain('一致する選択可能な地域がありません')
    expect(input.element.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', bubbles: true, cancelable: true,
    }))).toBe(false)
    expect(repository.create).not.toHaveBeenCalled()
  })

  it('supports ArrowUp/Down and Enter without sending the surrounding Create form', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    input.focus()
    await flushPromises()
    const options = () => page.get('[role="listbox"]').findAll('[role="option"]')
    const firstId = options()[0]!.attributes('id')
    expect(input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))).toBe(false)
    await flushPromises()
    expect(input.getAttribute('aria-activedescendant')).toBe(firstId)

    expect(input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))).toBe(false)
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toHaveLength(1)
    expect(repository.create).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-expanded')).toBe('false')

    await page.get('#create-destination').trigger('click')
    const lastId = options()[options().length - 1]!.attributes('id')
    expect(input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))).toBe(false)
    await flushPromises()
    expect(input.getAttribute('aria-activedescendant')).toBe(lastId)
  })

  it('closes with Escape, Tab and outside pointer, retaining the selection and natural Tab navigation', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    input.focus()
    await flushPromises()
    expect(input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))).toBe(false)
    await flushPromises()
    expect(page.find('[role="listbox"]').exists()).toBe(false)

    await page.get('#create-destination').trigger('click')
    expect(input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))).toBe(true)
    await flushPromises()
    expect(page.find('[role="listbox"]').exists()).toBe(false)

    await page.get('#create-destination').trigger('click')
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([])
  })

  it('waits for click to select, retains mouse focus and separates all-selected from no match', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    input.focus()
    await flushPromises()
    const first = page.get('[role="option"]').element
    // Primary mouse press is allowed to prevent focus loss, but MUST NOT commit a Region.
    expect(first.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, isPrimary: true, pointerType: 'mouse', button: 0,
    }))).toBe(false)
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([])
    expect(page.find('[role="listbox"]').exists()).toBe(true)
    expect(document.activeElement).toBe(input)

    first.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, pointerType: 'mouse', button: 0, isPrimary: true,
    }))
    await page.get('[role="option"]').trigger('click', { detail: 1, button: 0 })
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Hokkaido])
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(document.activeElement).toBe(input)

    const labels = ['東北', '関東', '中部', '関西', '中国', '四国', '九州', '沖縄']
    for (const label of labels) {
      await chooseRegion(page, label)
      await flushPromises()
    }
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toHaveLength(9)
    await page.get('#create-destination').trigger('click')
    expect(page.get('[role="status"]').text()).toContain('すべての地域を選択しました')
    expect(page.get('[role="listbox"]').findAll('[role="option"]')).toHaveLength(0)
  })

  it('does not select on secondary mouse press, touch scroll or cancelled touch', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    input.focus()
    await flushPromises()

    const option = page.get('[role="option"]').element
    expect(option.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, pointerType: 'mouse', button: 2, isPrimary: true,
    }))).toBe(true)
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([])
    expect(page.get('[role="listbox"]').exists()).toBe(true)

    // Touchでは preventDefault せず、スクロール／pointercancel の余地を残す。
    expect(option.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, pointerType: 'touch', button: 0, isPrimary: true,
    }))).toBe(true)
    input.blur()
    await flushPromises()
    expect(page.find('[role="listbox"]').exists()).toBe(true)
    option.dispatchEvent(new PointerEvent('pointercancel', {
      bubbles: true, pointerType: 'touch', button: 0, isPrimary: true,
    }))
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([])
    expect(page.find('[role="listbox"]').exists()).toBe(false)
  })

  it('commits a touch only after click and returns Focus to the search input', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    input.focus()
    await flushPromises()

    const option = page.get('[role="option"]').element
    option.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, pointerType: 'touch', button: 0, isPrimary: true,
    }))
    input.blur()
    await flushPromises()
    expect(page.get('[role="listbox"]').exists()).toBe(true)
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([])
    option.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, pointerType: 'touch', button: 0, isPrimary: true,
    }))
    await page.get('[role="option"]').trigger('click', { detail: 1, button: 0 })
    await flushPromises()

    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Hokkaido])
    expect(page.find('[role="listbox"]').exists()).toBe(false)
    expect(document.activeElement).toBe(input)
  })

  it('scrolls the last active option into view after reopening with ArrowUp', async () => {
    const page = mountFocusPage(CreatePage)
    await flushPromises()
    const input = page.get<HTMLInputElement>('#create-destination').element
    input.focus()
    await flushPromises()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(page.find('[role="listbox"]').exists()).toBe(false)

    const oldScrollIntoView = Element.prototype.scrollIntoView
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    try {
      expect(input.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowUp', bubbles: true, cancelable: true,
      }))).toBe(false)
      await flushPromises()
      const options = page.get('[role="listbox"]').findAll('[role="option"]')
      const last = options[options.length - 1]!
      expect(last.text()).toBe('沖縄')
      expect(input.getAttribute('aria-activedescendant')).toBe(last.attributes('id'))
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
    }
    finally {
      Element.prototype.scrollIntoView = oldScrollIntoView
    }
  })

  it('never opens suggestions when disabled', async () => {
    const picker = mount(DestinationRegionPicker, {
      props: {
        layout:     RegionPickerLayout.Stacked,
        id:         'disabled-destination',
        modelValue: [],
        disabled:   true,
      },
    })
    await picker.get('#disabled-destination').trigger('focus')
    expect(picker.find('[role="listbox"]').exists()).toBe(false)
    expect(picker.get('#disabled-destination').attributes('aria-expanded')).toBe('false')
    picker.unmount()
  })

  it('URL の不明値や重複を取り除き、選択順のタイトルで初期化する', async () => {
    route.query.region = ['chugoku', null, 'unknown', 'chugoku', 'kansai']
    const page = mountPage(CreatePage)
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Chugoku, RegionId.Kansai])
    expect(page.get<HTMLInputElement>('#create-plan-title').element.value).toBe('中国・関西への旅')
  })

  it('Create 直アクセスは初回選択でタイトルを作り、空文字への編集も保護する', async () => {
    const page = mountPage(CreatePage)
    await flushPromises()
    const title = page.get<HTMLInputElement>('#create-plan-title')
    expect(title.element.value).toBe('')
    await chooseRegion(page, '関西')
    expect(title.element.value).toBe('関西への旅')

    await title.setValue('')
    await findButton(page, '関西を行き先から削除').trigger('click')
    await chooseRegion(page, '中国')
    expect(title.element.value).toBe('')
  })

  it('先に入力したタイトルを初回の地域選択で変えない', async () => {
    const page = mountPage(CreatePage)
    await flushPromises()
    const title = page.get<HTMLInputElement>('#create-plan-title')
    await title.setValue('自分で付けたプラン名')
    await chooseRegion(page, '関西')
    expect(title.element.value).toBe('自分で付けたプラン名')
  })

  it('検索入力で IME の Enter を通し、通常の Enter による親 Form の暗黙送信を防ぐ', async () => {
    const page = mountFocusPage(CreatePage)
    await fillCreate(page)
    const input = page.get<HTMLInputElement>('#create-destination').element
    expect(findButton(page, '作成する').element.disabled).toBe(false)

    input.focus()
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    input.value = 'ちゅうごく'
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    await flushPromises()
    const candidates = () => page.get('[role="listbox"]').findAll('[role="option"]')
    expect(candidates()).toHaveLength(8)
    expect(input.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', bubbles: true, cancelable: true, isComposing: true,
    }))).toBe(true)

    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    await flushPromises()
    expect(candidates().map(button => button.text())).toEqual(['中国'])
    expect(input.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', bubbles: true, cancelable: true,
    }))).toBe(false)
    expect(repository.create).not.toHaveBeenCalled()

    await chooseRegion(page, '中国')
    await flushPromises()
    expect(document.activeElement).toBe(input)
    const removeChina = findButton(page, '中国を行き先から削除').element
    focusAndKeyboardClick(findButton(page, '関西を行き先から削除').element)
    await flushPromises()
    expect(document.activeElement).toBe(removeChina)
    focusAndKeyboardClick(removeChina)
    await flushPromises()
    expect(document.activeElement).toBe(input)
    expect(findButton(page, '作成する').element.disabled).toBe(true)
  })

  it('Edit は訪問候補の再取得後も選択を保持し、行き先の外の Spot と一緒に保存する', async () => {
    const page = mountPage(EditPage)
    await flushPromises()
    await findButton(page, '関西を行き先から削除').trigger('click')
    await chooseRegion(page, '中国')
    await chooseRegion(page, '四国')
    expect(page.get('#visit-place').text()).toContain('清水寺（関西・京都市東山区）')
    await page.get('#visit-place').setValue(places[0]!.id)
    await findButton(page, '訪問予定に追加').trigger('click')

    await queries.get(`travel-plan:edit:places:${stored.id}`)!.refresh()
    await flushPromises()
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Chugoku, RegionId.Shikoku])
    await page.get('.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledExactlyOnceWith(
        stored.id,
        expect.objectContaining({ destinationRegionIds: [RegionId.Chugoku, RegionId.Shikoku] }),
        [{ placeId: places[0]!.id }],
    )
  })
})

describe('TravelPlan List / Create Page', () => {
  it.each([
    {
      label:          'Plan List',
      component:      ListPage,
      refreshLabel:   '旅行プラン一覧を更新',
      visibleContent: () => stored.title,
      loadingLabel:   LoadingLabel.TravelPlanFetch,
      defer() {
        const pending = Promise.withResolvers<readonly TravelPlan[]>()
        vi.mocked(repository.list).mockReturnValueOnce(pending.promise)
        return () => pending.resolve([TravelPlan.create(stored)])
      },
    },
    {
      label:          'Place List',
      component:      PlacePage,
      refreshLabel:   '場所の一覧を更新',
      visibleContent: () => places[0]!.name,
      loadingLabel:   LoadingLabel.PlaceFetch,
      defer() {
        const pending = Promise.withResolvers<readonly Place[]>()
        vi.mocked(placeRepository.list).mockReturnValueOnce(pending.promise)
        return () => pending.resolve(places)
      },
    },
  ])('$label は取得済み data の refresh 中もHeader 下の非 modal Overlay で操作を止め、完了後に解除する', async ({
    component,
    refreshLabel,
    visibleContent,
    loadingLabel,
    defer
  }) => {
    const page = mountPage(component)
    await flushPromises()
    const dialog = page.get<HTMLDialogElement>('dialog')
    expect(dialog.element.open).toBe(false)
    const complete = defer()

    await findButton(page, refreshLabel).trigger('click')
    expect(dialog.element.open).toBe(false)
    expect(page.get('.loading-overlay__below-header').text()).toBe(loadingLabel)
    expect(page.text()).toContain(visibleContent())
    expect(findButton(page, refreshLabel).element.disabled).toBe(true)

    complete()
    await flushPromises()
    expect(dialog.element.open).toBe(false)
    expect(findButton(page, refreshLabel).element.disabled).toBe(false)
  })

  it('List の初回 pending / 空状態を Query から描画し、Create への導線を持つ', async () => {
    let resolveList!: (value: readonly TravelPlan[]) => void
    vi.mocked(repository.list).mockImplementationOnce(() => new Promise(resolve => { resolveList = resolve }))
    const page = mountPage(ListPage)
    await flushPromises()
    expect(page.get('[role="status"]').text()).toContain('読み込んでいます')
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(page.findAllComponents(RouterLinkStub).map(link => link.props('to'))).toContainEqual({ name: 'travel-plan-create' })

    resolveList([])
    await flushPromises()
    expect(page.text()).toContain('旅行プランはまだありません')
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(queries.get('travel-plan:list')!.data.value).toEqual([])
  })

  it('Place一覧のdataをclientで観測し、refreshの更新でも記録するが失敗を成功扱いしない', async () => {
    const page = mountPage(PlacePage)
    await flushPromises()
    expect(recordTracking).toHaveBeenCalledExactlyOnceWith(TrackingEvent.PlaceListDataObserved)

    vi.mocked(placeRepository.list).mockResolvedValueOnce([...places])
    await findButton(page, '場所の一覧を更新').trigger('click')
    await flushPromises()
    expect(recordTracking.mock.calls).toEqual([
      [TrackingEvent.PlaceListDataObserved],
      [TrackingEvent.PlaceListDataObserved],
    ])

    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('query failure'))
    await findButton(page, '場所の一覧を更新').trigger('click')
    await flushPromises()
    expect(recordTracking).toHaveBeenCalledTimes(2)
  })

  it('Place 一覧の Illustration を名前にかかわらず Seed ID で選び、未知の ID には風景を表示する', async () => {
    vi.mocked(placeRepository.list).mockResolvedValueOnce([
      { ...places[0]!, name: '表示名を変更した清水寺' },
      places[1]!,
      { id: PlaceId.parse('01a16700-0000-7000-8000-000000000003'), name: '地中美術館', locality: '香川県直島町', regionId: RegionId.Shikoku },
      { id: PlaceId.parse('01a16700-0000-7000-8000-000000000999'), name: '清水寺', locality: '別の場所', regionId: RegionId.Kansai },
    ])
    const page = mountPage(PlacePage)
    await flushPromises()

    const illustrations = page.get('ul[aria-label="登録された場所"]').findAll('img')
    expect(illustrations.map(image => image.attributes('src'))).toEqual([
      kiyomizuDera, fushimiInari, chichuArtMuseum, journeyLandscape,
    ])
    expect(illustrations.map(image => image.attributes('alt'))).toEqual(['', '', '', ''])
  })

  it('List の失敗を安全に表示し、Retry 復旧後に Detail の named route を持つ', async () => {
    vi.mocked(repository.list).mockRejectedValueOnce(new Error('internal list failure'))
    const page = mountPage(ListPage)
    await flushPromises()
    expect(page.get('[role="alert"]').text()).not.toContain('internal list failure')
    await findButton(page, '旅行プラン一覧を更新').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.text()).toContain(stored.title)
    expect(page.findAllComponents(RouterLinkStub).map(link => link.props('to'))).toContainEqual({
      name:   'travel-plan-detail',
      params: { id: stored.id }
    })
    expect(repository.list).toHaveBeenCalledTimes(2)
    expect(repository.find).not.toHaveBeenCalled()
  })

  it('List の failure と Detail の取得 state を共有しない', async () => {
    vi.mocked(repository.list).mockRejectedValueOnce(new Error('list failure'))
    mountPage(ListPage)
    await flushPromises()
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(queries.get('travel-plan:list')!.status.value).toBe('error')
    expect(detail.find('[role="alert"]').exists()).toBe(false)
  })

  it('blank / invalid Create Form は送信せず、有効な入力になるまで作成を停止する', async () => {
    const page = mountPage(CreatePage)
    expect(findButton(page, '作成する').element.disabled).toBe(true)
    await page.get('form.create-form').trigger('submit')
    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.find).not.toHaveBeenCalled()
    expect(recordTracking).not.toHaveBeenCalled()
    await fillCreate(page)
    expect(findButton(page, '作成する').element.disabled).toBe(false)
    await findButton(page, 'ハイライトを追加').trigger('click')
    expect(findButton(page, '作成する').element.disabled).toBe(true)
    await page.get('#create-highlight-0').setValue('美術館')
    expect(findButton(page, '作成する').element.disabled).toBe(false)
  })

  it('Create は出発日だけのプランを登録できる', async () => {
    const page = mountPage(CreatePage)
    await page.get('#create-plan-title').setValue('帰着日未定の新しい旅')
    await chooseRegion(page, '関西')
    await page.get('#create-start-date').setValue('2027-05-01')
    expect(page.get<HTMLInputElement>('#create-end-date').element.value).toBe('')
    expect(findButton(page, '作成する').element.disabled).toBe(false)

    await page.get('form.create-form').trigger('submit')
    await flushPromises()
    expect(repository.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      startDate: '2027-05-01',
      endDate:   undefined,
    }), [])
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({ name: RouteName.TravelPlanDetail, params: { id: stored.id } })
  })

  it('作成フォームで Secondary の訪問追加を実行したときだけ記録しPlace IDは渡さない', async () => {
    const page = mountPage(CreatePage)
    await flushPromises()
    const add = page.getComponent(TravelPlanVisitInput).getComponent(Button)
    expect(add.props('variant')).toBe(ButtonVariant.Secondary)
    expect(add.attributes('type')).toBe('button')
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)
    expect(recordTracking).not.toHaveBeenCalled()
    await page.get('#visit-place').setValue(places[0]!.id)
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(false)
    await findButton(page, '訪問予定に追加').trigger('click')
    expect(page.get('[aria-label="訪問予定"]').text()).toContain(places[0]!.name)
    expect(recordTracking).toHaveBeenCalledExactlyOnceWith(TrackingEvent.PlanCreateVisitAdded)
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)
    expect(repository.create).not.toHaveBeenCalled()
  })

  it('Create pending 中の二重 submit を停止し、その invocation の ID へ移動する', async () => {
    let complete!: (value: TravelPlan) => void
    const navigation = Promise.withResolvers<void>()
    vi.mocked(navigateTo).mockReturnValueOnce(navigation.promise)
    vi.mocked(repository.create).mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
    const page = mountPage(CreatePage)
    await fillCreate(page)
    await page.get('form.create-form').trigger('submit')
    expect(page.get('dialog').text()).toBe(LoadingLabel.TravelPlanSave)
    expect(page.get('fieldset').attributes('disabled')).toBeDefined()
    await page.get('form.create-form').trigger('submit')
    expect(repository.create).toHaveBeenCalledOnce()
    expect(navigateTo).not.toHaveBeenCalled()
    expect(recordTracking).toHaveBeenCalledExactlyOnceWith('planCreateRequested')
    const created = TravelPlan.create({ ...stored, id: TravelPlanId.parse('01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af') })
    complete(created)
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({ name: 'travel-plan-detail', params: { id: created.id } })
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    await page.get('form.create-form').trigger('submit')
    expect(repository.create).toHaveBeenCalledOnce()
    expect(recordTracking.mock.calls).toEqual([['planCreateRequested'], ['planCreateSucceeded']])

    navigation.resolve()
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
  })

  it('Create 失敗後も入力を保持し、再送成功した結果だけで Detail へ移動する', async () => {
    vi.mocked(repository.create).mockRejectedValueOnce(new Error('private create failure'))
    const startForm = useTravelPlanStartFormState()
    startForm.value.destinationRegionIds = [RegionId.Chugoku]
    const page = mountPage(CreatePage)
    await fillCreate(page)
    await page.get('form.create-form').trigger('submit')
    await flushPromises()
    expect(recordTracking).toHaveBeenCalledExactlyOnceWith('planCreateRequested')
    expect(lastErrorMessage()).not.toContain('private create failure')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#create-plan-title').element.value).toBe('新しい旅')
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Kansai])
    expect(navigateTo).not.toHaveBeenCalled()
    expect(startForm.value.destinationRegionIds).toEqual([RegionId.Chugoku])
    await page.get('form.create-form').trigger('submit')
    await flushPromises()
    expect(startForm.value.destinationRegionIds).toEqual([])
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({ name: 'travel-plan-detail', params: { id: stored.id } })
    expect(repository.create).toHaveBeenCalledTimes(2)
    expect(recordTracking.mock.calls).toEqual([['planCreateRequested'], ['planCreateRequested'], ['planCreateSucceeded']])
  })

  it('Tracking の同期例外と非同期 rejection を隔離し、Create と成功通知・遷移を継続する', async () => {
    recordTracking.mockImplementationOnce(() => {
      throw new Error('tracking initialization failed')
    })
    recordTracking.mockRejectedValueOnce(new Error('tracking rejected'))
    const page = mountPage(CreatePage)
    await fillCreate(page)

    await page.get('form.create-form').trigger('submit')
    await flushPromises()

    expect(repository.create).toHaveBeenCalledOnce()
    expect(recordTracking.mock.calls).toEqual([['planCreateRequested'], ['planCreateSucceeded']])
    expect(notifications.error).not.toHaveBeenCalled()
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('旅行プランを作成しました。')
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({ name: 'travel-plan-detail', params: { id: stored.id } })
  })
})

async function fillCreate(page: VueWrapper): Promise<void> {
  await page.get('#create-plan-title').setValue('新しい旅')
  await chooseRegion(page, '関西')
  await page.get('#create-start-date').setValue('2027-05-01')
  await page.get('#create-end-date').setValue('2027-05-03')
}

describe('Create / Edit の native Form semantics', () => {
  const forms = [
    { label: 'Create', component: CreatePage, prefix: 'create', formSelector: '.create-form', stopLabel: '作成をやめる' },
    { label: 'Edit', component: EditPage, prefix: 'edit', formSelector: '.edit-form', stopLabel: '編集をやめる' },
  ]

  it.each(forms)('$label の Label / Group と Submit の Form owner を保ち、一回だけ保存する', async ({ component, prefix, formSelector, stopLabel }) => {
    const page = mountPage(component)
    // form属性とlabel.controlの参照解決には、実際のDocument内の関連を使う。
    const host = document.createElement('div')
    document.body.append(host)
    host.append(page.element)

    try {
      await flushPromises()
      if (component === CreatePage) {
        await fillCreate(page)
        await findButton(page, 'ハイライトを追加').trigger('click')
      }
      await page.get(`#${prefix}-highlight-0`).setValue('美術館を巡る')

      for (const [suffix, labelText, required] of [
        ['plan-title', 'プラン名', true],
        ['destination', '行き先の地域を検索', false],
        ['start-date', '出発日', true],
        ['end-date', '帰着日（任意）', false],
        ['description', '旅程の補足説明', false],
        ['highlight-0', 'ハイライト 1', true],
      ] as const) {
        const id = `${prefix}-${suffix}`
        const input = page.get(`#${id}`)
        const label = page.get<HTMLLabelElement>(`label[for="${id}"]`)
        expect(label.text()).toBe(labelText)
        expect(label.element.control).toBe(input.element)
        expect(input.attributes('required') !== undefined).toBe(required)
      }
      const highlightGroup = page.get(`#${prefix}-highlight-0`).element.closest('fieldset')
      expect(highlightGroup?.querySelector('legend')?.textContent).toBe('旅のハイライト')

      const form = page.get<HTMLFormElement>(formSelector)
      const submit = page.get<HTMLButtonElement>('button[type="submit"]')
      expect(page.findAll('form')).toHaveLength(1)
      expect(page.findAll('button[type="submit"]')).toHaveLength(1)
      expect(submit.element.form).toBe(form.element)
      expect(form.element.contains(submit.element)).toBe(component === CreatePage)
      if (component === EditPage) {
        expect(submit.attributes('form')).toBe('travel-plan-content-form')
      }
      expect(submit.element.disabled).toBe(false)

      const completion = Promise.withResolvers<TravelPlanWithPlaces>()
      const operation = component === CreatePage ? repository.create : repository.update
      vi.mocked(operation).mockReturnValueOnce(completion.promise)
      const nativeSubmit = vi.fn()
      form.element.addEventListener('submit', nativeSubmit)
      submit.element.click()
      await flushPromises()
      expect(nativeSubmit).toHaveBeenCalledOnce()
      expect(operation).toHaveBeenCalledOnce()
      const cancelLinks = page.findAllComponents(RouterLinkStub).filter(link => link.text() === stopLabel)
      expect(cancelLinks).toHaveLength(2)
      for (const link of cancelLinks) {
        expect(link.element.closest('[inert]')).not.toBeNull()
      }
      expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)

      // Pending中にnative submitが再発しても、Commandは二重に開始しない。
      form.element.requestSubmit(submit.element)
      await flushPromises()
      expect(operation).toHaveBeenCalledOnce()
      expect(navigateTo).not.toHaveBeenCalled()

      completion.resolve(TravelPlan.createWithPlaces({ ...stored, visits: [] }))
      await flushPromises()
      expect(navigateTo).toHaveBeenCalledExactlyOnceWith({
        name: RouteName.TravelPlanDetail, params: { id: stored.id },
      })
    }
    finally {
      host.remove()
    }
  })

  it.each(forms)('$label の上下の中止 Link は入力済み Form を送らず、既知の親画面を指す', async ({ component, formSelector, stopLabel }) => {
    const page = mountFocusPage(component)
    await flushPromises()
    if (component === CreatePage) {
      await fillCreate(page)
    }
    else {
      await page.get('#edit-plan-title').setValue('保存しない変更')
    }

    const form = page.get<HTMLFormElement>(formSelector).element
    const submit = page.get<HTMLButtonElement>('button[type="submit"]').element
    const nativeSubmit = vi.fn()
    form.addEventListener('submit', nativeSubmit)
    expect(submit.disabled).toBe(false)

    const cancelLinks = page.findAllComponents(RouterLinkStub).filter(link => link.text() === stopLabel)
    expect(cancelLinks).toHaveLength(2)
    const [headerCancel, footerCancel] = cancelLinks
    expect(headerCancel!.element.closest('header')).not.toBeNull()
    const footerActions = submit.parentElement!
    const actions = Array.from(footerActions.children)
    expect(footerCancel!.element.parentElement).toBe(footerActions)
    expect(actions.indexOf(footerCancel!.element)).toBeLessThan(actions.indexOf(submit))

    const destination = component === CreatePage
        ? { name: RouteName.TravelPlanList }
        : { name: RouteName.TravelPlanDetail, params: { id: stored.id } }
    for (const link of cancelLinks) {
      expect(link.element.tagName).toBe('A')
      expect(link.props('to')).toEqual(destination)
      // RouterLinkStubではnamed routeとnative submitを確認し、実際の遷移はBrowserで確認する。
      const anchor = link.element as HTMLAnchorElement
      anchor.click()
      await flushPromises()
      expect(nativeSubmit).not.toHaveBeenCalled()
      expect(repository.create).not.toHaveBeenCalled()
      expect(repository.update).not.toHaveBeenCalled()
    }
  })
})

describe('共通の項目削除と内部 Navigation', () => {
  it.each([
    { label: 'Create', component: CreatePage, selector: '#create-highlight-0', form: '.create-form', save: '作成する' },
    { label: 'Edit', component: EditPage, selector: '#edit-highlight-0', form: '.edit-form', save: '保存する' },
  ])('$label のハイライト削除は未保存の Form だけを変更し、保存時に一度だけ反映する', async ({ component, selector, form, save }) => {
    const page = mountPage(component)
    await flushPromises()
    if (component === CreatePage) {
      await fillCreate(page)
      await findButton(page, 'ハイライトを追加').trigger('click')
    }
    await page.get(selector).setValue('取り除くハイライト')

    const remove = page.findAllComponents(RemoveItemButton).find(button => button.props('label') === 'ハイライト 1 を削除')
    expect(remove).toBeDefined()
    expect(remove!.attributes('type')).toBe('button')
    await remove!.trigger('click')
    expect(page.find(selector).exists()).toBe(false)
    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.update).not.toHaveBeenCalled()
    expect(visitRepository.remove).not.toHaveBeenCalled()
    expect(findButton(page, save).element.disabled).toBe(false)

    await page.get(form).trigger('submit')
    await flushPromises()
    if (component === CreatePage) {
      expect(repository.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ highlights: [] }), [])
    }
    else {
      expect(repository.update).toHaveBeenCalledExactlyOnceWith(stored.id, expect.objectContaining({ highlights: [] }), [])
    }
  })

  it('Plan List は Global Navigation を本文で重複させず、新規作成への操作を保つ', async () => {
    const page = mountPage(ListPage)
    await flushPromises()

    const routes = page.findAllComponents(RouterLinkStub).map(link => link.props('to'))
    expect(routes).not.toContainEqual({ name: RouteName.Home })
    expect(routes).not.toContainEqual({ name: RouteName.PlaceList })
    expect(routes).toContainEqual({ name: RouteName.TravelPlanCreate })
    expect(recordTracking).not.toHaveBeenCalled()
  })

  it('Detail は Global Navigation を本文で重複させず、プラン固有の操作を保つ', async () => {
    const page = mountPage(DetailPage)
    await flushPromises()

    const links = page.findAllComponents(RouterLinkStub)
    const routes = links.map(link => link.props('to'))
    expect(routes).not.toContainEqual({ name: RouteName.TravelPlanList })
    expect(routes).not.toContainEqual({ name: RouteName.Home })
    expect(routes).not.toContainEqual({ name: RouteName.PlaceList })
    expect(links.map(link => link.text())).toEqual(expect.arrayContaining(['編集する', '見積・予算を管理']))
    expect(findButton(page, '旅行プランを更新').element.disabled).toBe(false)
  })
})

describe('Place 一覧と Detail の Visit composition', () => {
  it('Plan Pending でも Details / Visits を mount し、Place Query を独立して開始する', async () => {
    const pendingPlan = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.find).mockReturnValueOnce(pendingPlan.promise)
    const page = mountPage(DetailPage)
    await flushPromises()

    expect(repository.find).toHaveBeenCalledOnce()
    expect(placeRepository.list).toHaveBeenCalledOnce()
    expect(queries.get(`travel-plan:detail:places:${stored.id}`)!.status.value).toBe('success')
    expect(page.find('.travel-plan-details').exists()).toBe(true)
    expect(page.find('.plan-visits').exists()).toBe(true)
    expect(page.get('#travel-plan-title').text()).toBe('')
    expect(page.get('.loading-overlay__content').attributes('aria-busy')).toBe('true')
    expect(page.get('.loading-overlay__below-header').text()).toBe(LoadingLabel.TravelPlanFetch)
    expect(page.get('.visit-form fieldset').attributes('disabled')).toBeDefined()
    expect(page.text()).not.toContain('訪問予定はまだありません')
    await page.get('.visit-form').trigger('submit')
    expect(visitRepository.add).not.toHaveBeenCalled()

    pendingPlan.resolve(TravelPlan.createWithPlaces({ ...stored, visits: [] }))
    await flushPromises()
    expect(page.get('#travel-plan-title').text()).toBe(stored.title)
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(page.get('.loading-overlay__content').attributes('aria-busy')).toBe('false')
  })

  it('Place Pending は Plan Query の完了を止めず、Find 成功した0件を表示する', async () => {
    const pendingPlaces = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockReturnValueOnce(pendingPlaces.promise)
    const page = mountPage(DetailPage)
    await flushPromises()

    expect(repository.find).toHaveBeenCalledOnce()
    expect(placeRepository.list).toHaveBeenCalledOnce()
    expect(page.get('#travel-plan-title').text()).toBe(stored.title)
    expect(page.find('.plan-visits').exists()).toBe(true)
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(page.get('.loading-overlay__below-header').text()).toBe(LoadingLabel.PlaceFetch)
    pendingPlaces.resolve(places)
    await flushPromises()
    expect(page.text()).toContain('訪問予定はまだありません')
  })

  it('Plan / Place が同時に失敗しても各 Toast と回復操作を独立させる', async () => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private plan failure'))
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private places failure'))
    const page = mountPage(DetailPage)
    await flushPromises()

    expect(page.findAll('[role="alert"]')).toHaveLength(2)
    expect(notifications.error).toHaveBeenCalledTimes(2)
    expect(page.get('#travel-plan-title').text()).toBe('')
    expect(findButton(page, '場所をもう一度読み込む').element.disabled).toBe(false)
    await findButton(page, '場所をもう一度読み込む').trigger('click')
    await flushPromises()
    expect(page.findAll('[role="alert"]')).toHaveLength(1)
    expect(repository.find).toHaveBeenCalledOnce()
    expect(placeRepository.list).toHaveBeenCalledTimes(2)
    expect(page.text()).not.toContain('訪問予定はまだありません')
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)

    await findButton(page, '旅行プランを更新').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get('#travel-plan-title').text()).toBe(stored.title)
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(placeRepository.list).toHaveBeenCalledTimes(2)
  })

  it('Detail の再取得中も編集導線の DOM を保ち、操作だけをHeader 下の非 modal Overlay で停止する', async () => {
    const page = mountPage(DetailPage)
    await flushPromises()
    const getEditLink = () => page.findAllComponents(RouterLinkStub)
        .find(link => (link.props('to') as { name: string }).name === RouteName.TravelPlanEdit)!
    const editLink = getEditLink().element
    const pending = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.find).mockReturnValueOnce(pending.promise)

    await findButton(page, '旅行プランを更新').trigger('click')
    expect(getEditLink().element).toBe(editLink)
    expect(getEditLink().attributes('aria-disabled')).toBe('true')
    expect(getEditLink().attributes('tabindex')).toBe('-1')
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(page.get('.loading-overlay__below-header').text()).toBe(LoadingLabel.TravelPlanFetch)

    pending.resolve(TravelPlan.createWithPlaces({ ...stored, visits: [] }))
    await flushPromises()
    expect(getEditLink().element).toBe(editLink)
    expect(getEditLink().attributes('aria-disabled')).toBe('false')
    expect(getEditLink().attributes('tabindex')).toBeUndefined()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
  })

  it('Detail の一つの更新操作で Content と Visit[] を同じ Plan GET から置き換える', async () => {
    const page = mountPage(DetailPage)
    await flushPromises()
    stored = TravelPlan.create({ ...stored, title: TravelPlanTitle.parse('更新後のプラン') })
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])

    await findButton(page, '旅行プランを更新').trigger('click')
    await flushPromises()

    expect(page.get('#travel-plan-title').text()).toBe('更新後のプラン')
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    expect(page.findAll('.refresh-button')).toHaveLength(1)
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(visitRepository.list).not.toHaveBeenCalled()
    expect(placeRepository.list).toHaveBeenCalledOnce()
  })

  it.each(['add', 'remove'] as const)('%s 成功後の Plan 同期を pending の旧 GET で捨てず、遅い旧 snapshot でも保存済み Visit を表示する', async (operation) => {
    const visit = { id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }
    if (operation === 'remove') storedVisits.set(stored.id, [visit])
    const page = mountPage(DetailPage)
    await flushPromises()
    const mutation = Promise.withResolvers<void>()
    if (operation === 'add') {
      vi.mocked(visitRepository.add).mockImplementationOnce(async () => {
        await mutation.promise
        return visit
      })
      await page.get('#visit-place').setValue(places[0]!.id)
      await page.get('.visit-form').trigger('submit')
    }
    else {
      vi.mocked(visitRepository.remove).mockReturnValueOnce(mutation.promise)
      await page.get('button[aria-label="清水寺を訪問予定から削除"]').trigger('click')
    }

    const mutationLabel = operation === 'add'
        ? LoadingLabel.TravelPlanVisitAdd
        : LoadingLabel.TravelPlanVisitRemove
    expect(page.get('dialog').text()).toBe(mutationLabel)

    const oldSnapshot = TravelPlan.createWithPlaces({
      ...stored,
      visits: (storedVisits.get(stored.id) ?? []).map(visit => ({
        ...visit,
        place: places.find(place => place.id === visit.placeId)!
      })),
    })
    const oldGet = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.find).mockReturnValueOnce(oldGet.promise)
    // 単一 Overlay は手動操作を止めるが、既存 GET と Command の並行完了を fixture で再現する。
    expect(findButton(page, '旅行プランを更新').element.disabled).toBe(true)
    void queries.get(`travel-plan:detail:${stored.id}`)!.refresh()
    await flushPromises()
    // Query と Command が同時に Pending でも Command の文言を優先する。
    expect(page.get('dialog').text()).toBe(mutationLabel)
    storedVisits.set(stored.id, operation === 'add' ? [visit] : [])
    mutation.resolve()
    await flushPromises()
    oldGet.resolve(oldSnapshot)
    await flushPromises()

    const query = queries.get(`travel-plan:detail:${stored.id}`)!
    expect((query.data.value as TravelPlanWithPlaces).visits).toEqual(operation === 'add' ? [{
      ...visit,
      place: places[0]
    }] : [])
    expect(page.find('[aria-label="訪問予定"]').exists()).toBe(operation === 'add')
    if (operation === 'add') expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    else expect(page.text()).toContain('訪問予定はまだありません')
    expect(repository.find).toHaveBeenCalledTimes(3)
    expect(notifications.success).toHaveBeenCalledOnce()
  })

  it.each([['Create', CreatePage], ['Edit', EditPage]] as const)('%s の Place Retry は通信完了前に feedback だけを消し、Query を clear しない', async (_label, component) => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private places failure'))
    const page = mountPage(component)
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(true)

    const retry = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockImplementationOnce(() => retry.promise)
    const key = component === CreatePage ? 'travel-plan:create:places' : `travel-plan:edit:places:${stored.id}`
    const query = queries.get(key)!
    const clear = vi.spyOn(query, 'clear')
    await findButton(page, '場所をもう一度読み込む').trigger('click')
    expect(query.pending.value).toBe(true)
    expect(query.error.value).toBeDefined()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.text()).toContain('場所を読み込んでいます')
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(page.get('.loading-overlay__below-header').text()).toBe(LoadingLabel.PlaceFetch)
    expect(clear).not.toHaveBeenCalled()
    retry.resolve(places)
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
  })

  it.each([['Create', CreatePage], ['Edit', EditPage], ['Detail', DetailPage]] as const)('%s の Place 失敗は一件の Toast と Inline で示し、Retry 成功で Inline だけを解除する', async (_label, component) => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private places failure'))
    const page = mountPage(component)
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(true)
    expect(notifications.error).toHaveBeenCalledOnce()
    expect(lastErrorMessage()).not.toContain('private places failure')
    await findButton(page, '場所をもう一度読み込む').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(notifications.error).toHaveBeenCalledOnce()
  })

  it.each([['Create', CreatePage], ['Edit', EditPage]] as const)('%s の保存失敗は Toast だけで通知し、Form を保持して再送できる', async (_label, component) => {
    const operation = component === CreatePage ? repository.create : repository.update
    vi.mocked(operation).mockRejectedValueOnce(new Error('private save failure'))
    const page = mountPage(component)
    await flushPromises()
    if (component === CreatePage) await fillCreate(page)
    const form = component === CreatePage ? '.create-form' : '.edit-form'
    await page.get(form).trigger('submit')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(notifications.error).toHaveBeenCalledOnce()
    expect(lastErrorMessage()).not.toContain('private save failure')

    const retry = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(operation).mockImplementationOnce(() => retry.promise)
    await page.get(form).trigger('submit')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(navigateTo).not.toHaveBeenCalled()
    retry.resolve(stored)
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(navigateTo).toHaveBeenCalledOnce()
    expect(notifications.error).toHaveBeenCalledOnce()
  })

  it('Edit の保存失敗通知を Place の更新で再通知せず、未保存入力も保持する', async () => {
    vi.mocked(repository.update).mockRejectedValueOnce(new Error('private save failure'))
    const page = mountPage(EditPage)
    await flushPromises()
    await page.get('.edit-form').trigger('submit')
    await flushPromises()
    const message = lastErrorMessage()
    await queries.get(`travel-plan:edit:places:${stored.id}`)!.refresh()
    await flushPromises()
    expect(lastErrorMessage()).toBe(message)
    expect(notifications.error).toHaveBeenCalledOnce()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
  })

  it('Create で複数の Place を未保存選択し、一つの作成 Command へ全 ID を渡す', async () => {
    const page = mountPage(CreatePage)
    await fillCreate(page)
    for (const place of places) {
      await page.get('#visit-place').setValue(place.id)
      await findButton(page, '訪問予定に追加').trigger('click')
    }
    expect(page.get('[aria-label="訪問予定"]').findAll('li')).toHaveLength(2)
    expect(page.findAllComponents(RemoveItemButton).map(button => button.props('label'))).toContain('清水寺を訪問予定から削除')
    expect(repository.create).not.toHaveBeenCalled()
    expect(visitRepository.add).not.toHaveBeenCalled()
    await page.get('button[aria-label="清水寺を訪問予定から削除"]').trigger('click')
    await page.get('#visit-place').setValue(places[0]!.id)
    await findButton(page, '訪問予定に追加').trigger('click')
    await page.get('.create-form').trigger('submit')
    await flushPromises()
    expect(repository.create).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: '新しい旅' }),
        [places[1]!.id, places[0]!.id],
    )
    expect(visitRepository.add).not.toHaveBeenCalled()
    expect(visitRepository.remove).not.toHaveBeenCalled()
  })

  it('Create の未保存選択は破棄でき、次の Create instance へ持ち越さない', async () => {
    const first = mountPage(CreatePage)
    await fillCreate(first)
    await first.get('#visit-place').setValue(places[0]!.id)
    await findButton(first, '訪問予定に追加').trigger('click')
    first.unmount()
    pages.splice(pages.indexOf(first), 1)
    const second = mountPage(CreatePage)
    await flushPromises()
    expect(second.text()).toContain('訪問予定はまだありません')
    expect(repository.create).not.toHaveBeenCalled()
    expect(visitRepository.add).not.toHaveBeenCalled()
  })

  it.each([['Create', CreatePage], ['Edit', EditPage]] as const)('%s は Place 取得失敗中に保存せず、Retry 後も基本情報を保持する', async (_label, component) => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private places failure'))
    const page = mountPage(component)
    await flushPromises()
    if (component === CreatePage) await fillCreate(page)
    else await page.get('#edit-plan-title').setValue('未保存の基本情報')
    const form = component === CreatePage ? '.create-form' : '.edit-form'
    const title = component === CreatePage ? '#create-plan-title' : '#edit-plan-title'
    expect(page.get('[role="alert"]').text()).not.toContain('private places failure')
    await page.get(form).trigger('submit')
    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.update).not.toHaveBeenCalled()
    await findButton(page, '場所をもう一度読み込む').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>(title).element.value).toBe(component === CreatePage ? '新しい旅' : '未保存の基本情報')
    expect(findButton(page, component === CreatePage ? '作成する' : '保存する').element.disabled).toBe(false)
  })

  it('Edit は対応する Place のない Visit を勝手に消去せず、利用者の明示削除後に保存を許す', async () => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    vi.mocked(placeRepository.list).mockResolvedValueOnce([])
    const page = mountPage(EditPage)
    await flushPromises()
    expect(page.get('[role="alert"]').text()).toContain('対応する場所が見つかりません')
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('取得できない場所')
    await page.get('button[aria-label="取得できない場所を訪問予定から削除"]').trigger('click')
    await flushPromises()
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(repository.update).not.toHaveBeenCalled()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
  })

  it('Detail の × は即時削除し、Plan Query の再取得で候補へ戻す', async () => {
    storedVisits.set(stored.id, places.map(place => ({ id: TravelPlanVisitId.parse(place.id), travelPlanId: stored.id, placeId: place.id })))
    const page = mountPage(DetailPage)
    await flushPromises()
    const remove = page.get<HTMLButtonElement>('button[aria-label="清水寺を訪問予定から削除"]')
    expect(page.findAllComponents(RemoveItemButton).map(button => button.props('label'))).toContain('清水寺を訪問予定から削除')
    expect(remove.attributes('type')).toBe('button')
    await remove.trigger('click')
    await flushPromises()
    expect(visitRepository.remove).toHaveBeenCalledExactlyOnceWith(stored.id, places[0]!.id)
    expect(page.get('[aria-label="訪問予定"]').text()).not.toContain('清水寺')
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('伏見稲荷大社')
    expect(page.find(`option[value="${places[0]!.id}"]`).exists()).toBe(true)
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('訪問予定から削除しました。')
    expect(visitRepository.list).not.toHaveBeenCalled()
    expect(placeRepository.list).toHaveBeenCalledOnce()
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('削除中の追加・再削除を抑止し、失敗では元の一覧を保って再試行できる', async () => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    const pending = Promise.withResolvers<void>()
    vi.mocked(visitRepository.remove).mockImplementationOnce(() => pending.promise)
    const page = mountPage(DetailPage)
    await flushPromises()
    await page.get('#visit-place').setValue(places[1]!.id)
    const remove = page.get<HTMLButtonElement>('button[aria-label="清水寺を訪問予定から削除"]')
    await remove.trigger('click')
    expect(remove.element.disabled).toBe(true)
    expect(page.get('.visit-form fieldset').attributes('disabled')).toBeDefined()
    await remove.trigger('click')
    await page.get('.visit-form').trigger('submit')
    expect(visitRepository.remove).toHaveBeenCalledOnce()
    expect(visitRepository.add).not.toHaveBeenCalled()
    pending.reject(new Error('private delete failure'))
    await flushPromises()
    expect(lastErrorMessage()).toContain('削除に失敗')
    expect(lastErrorMessage()).not.toContain('private delete failure')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    expect(notifications.success).not.toHaveBeenCalled()
    expect(visitRepository.list).not.toHaveBeenCalled()
    await remove.trigger('click')
    await flushPromises()
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(notifications.success).toHaveBeenCalledOnce()
  })

  it('削除成功後の refresh failure は Retry で復旧する', async () => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    const page = mountPage(DetailPage)
    await flushPromises()
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private refresh failure'))
    await page.get('button[aria-label="清水寺を訪問予定から削除"]').trigger('click')
    await flushPromises()
    expect(notifications.success).toHaveBeenCalledOnce()
    expect(page.get('[role="alert"]').exists()).toBe(true)
    expect(page.text()).not.toContain('訪問予定はまだありません')
    await findButton(page, '旅行プランを更新').trigger('click')
    await flushPromises()
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('Edit 保存中は × の削除も開始できない', async () => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    const update = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.update).mockImplementationOnce(() => update.promise)
    const page = mountPage(EditPage)
    await flushPromises()
    await page.get('.edit-form').trigger('submit')
    const remove = page.get<HTMLButtonElement>('button[aria-label="清水寺を訪問予定から削除"]')
    expect(remove.element.disabled).toBe(true)
    await remove.trigger('click')
    expect(visitRepository.remove).not.toHaveBeenCalled()
    update.resolve(stored)
    await flushPromises()
  })

  it('Edit の追加・削除は未保存で、基本情報と全 Place ID を一回の保存へ渡す', async () => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    const page = mountPage(EditPage)
    await flushPromises()
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    expect(page.find('.visit-form').exists()).toBe(false)
    const add = page.getComponent(TravelPlanVisitInput).getComponent(Button)
    expect(add.props('variant')).toBe(ButtonVariant.Secondary)
    expect(add.attributes('type')).toBe('button')
    expect(page.findAllComponents(RemoveItemButton).map(button => button.props('label'))).toContain('清水寺を訪問予定から削除')
    await page.get('#edit-plan-title').setValue('未保存のプラン名')
    await page.get('button[aria-label="清水寺を訪問予定から削除"]').trigger('click')
    await page.get('#visit-place').setValue(places[1]!.id)
    await findButton(page, '訪問予定に追加').trigger('click')
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('伏見稲荷大社')
    expect(storedVisits.get(stored.id)).toEqual([{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    expect(repository.update).not.toHaveBeenCalled()
    expect(visitRepository.add).not.toHaveBeenCalled()
    expect(visitRepository.remove).not.toHaveBeenCalled()
    expect(notifications.success).not.toHaveBeenCalled()

    await page.get('.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledExactlyOnceWith(
        stored.id,
        expect.objectContaining({ title: '未保存のプラン名' }),
        [{ placeId: places[1]!.id }],
    )
    expect(stored.visits.map(visit => visit.placeId)).toEqual([places[1]!.id])
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(navigateTo).toHaveBeenCalledOnce()
  })

  it.each(['add', 'remove'] as const)('Edit では遅延した個別 %s を開始せず、一括保存完了まで遷移しない', async (operation) => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    const individual = Promise.withResolvers<never>()
    vi.mocked(visitRepository.add).mockImplementationOnce(() => individual.promise)
    vi.mocked(visitRepository.remove).mockImplementationOnce(() => individual.promise)
    const update = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.update).mockImplementationOnce(() => update.promise)
    const page = mountPage(EditPage)
    await flushPromises()
    if (operation === 'add') {
      await page.get('#visit-place').setValue(places[1]!.id)
      await findButton(page, '訪問予定に追加').trigger('click')
    }
    else {
      await page.get('button[aria-label="清水寺を訪問予定から削除"]').trigger('click')
    }
    await page.get('.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(visitRepository.add).not.toHaveBeenCalled()
    expect(visitRepository.remove).not.toHaveBeenCalled()
    expect(navigateTo).not.toHaveBeenCalled()
    expect(page.get<HTMLSelectElement>('#visit-place').element.disabled).toBe(true)
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)
    await page.get('.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()

    const ids = operation === 'add' ? places.map(place => place.id) : []
    storedVisits.set(stored.id, ids.map(placeId => ({ id: TravelPlanVisitId.parse(placeId), travelPlanId: stored.id, placeId })))
    update.resolve(TravelPlan.create({ ...stored, visits: storedVisits.get(stored.id)! }))
    await flushPromises()
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(navigateTo).toHaveBeenCalledOnce()
    const detail = mountPage(DetailPage)
    await flushPromises()
    if (operation === 'add') expect(detail.get('[aria-label="訪問予定"]').text()).toContain('伏見稲荷大社')
    else expect(detail.text()).toContain('訪問予定はまだありません')
  })

  it('Edit の一括保存失敗で未保存 Visit を保ち、再試行まで個別送信しない', async () => {
    const update = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.update).mockImplementationOnce(() => update.promise)
    const page = mountPage(EditPage)
    await flushPromises()
    await page.get('#visit-place').setValue(places[0]!.id)
    await findButton(page, '訪問予定に追加').trigger('click')
    await page.get('.edit-form').trigger('submit')
    update.reject(new Error('private update failure'))
    await flushPromises()
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    expect(stored.visits).toEqual([])
    expect(navigateTo).not.toHaveBeenCalled()
    expect(notifications.success).not.toHaveBeenCalled()
    await page.get('.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledTimes(2)
    expect(stored.visits).toHaveLength(1)
    expect(visitRepository.add).not.toHaveBeenCalled()
  })

  it('Edit の未保存 Visit は画面破棄で失われ、Detail と Server は変わらない', async () => {
    const edit = mountPage(EditPage)
    await flushPromises()
    await edit.get('#visit-place').setValue(places[0]!.id)
    await findButton(edit, '訪問予定に追加').trigger('click')
    edit.unmount()
    pages.splice(pages.indexOf(edit), 1)
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(detail.text()).toContain('訪問予定はまだありません')
    expect(repository.update).not.toHaveBeenCalled()
    expect(visitRepository.add).not.toHaveBeenCalled()
  })

  it('Detail の取得 failure を Edit に持ち越さず、Plan / Place Query を Page ごとに独立させる', async () => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private detail failure'))
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(detail.find('[role="alert"]').exists()).toBe(true)
    const edit = mountPage(EditPage)
    await flushPromises()
    expect(edit.find('[role="alert"]').exists()).toBe(false)
    expect(edit.text()).toContain('訪問予定はまだありません')
    expect(queries.get(`travel-plan:detail:${stored.id}`)!.status.value).toBe('error')
    expect(queries.get(`travel-plan:edit:${stored.id}`)!.status.value).toBe('success')
    expect(visitRepository.list).not.toHaveBeenCalled()
  })

  it('Place の pending / empty / failure / retry を区別し、安全な message で復旧する', async () => {
    const pending = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockImplementationOnce(() => pending.promise)
    const page = mountPage(PlacePage)
    await flushPromises()
    expect(page.text()).toContain('場所を読み込んでいます')
    expect(page.text()).not.toContain('表示できる場所はありません')
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(page.find('.loading-overlay__below-header').exists()).toBe(true)
    pending.reject(new Error('private place failure'))
    await flushPromises()
    expect(page.get('[role="alert"]').text()).not.toContain('private place failure')
    expect(lastErrorMessage()).not.toContain('private place failure')
    expect(page.text()).not.toContain('表示できる場所はありません')
    const recovery = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockReturnValueOnce(recovery.promise)
    await findButton(page, '場所の一覧を更新').trigger('click')
    await flushPromises()
    expect(page.text()).not.toContain('表示できる場所はありません')
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(page.find('.loading-overlay__below-header').exists()).toBe(true)

    recovery.resolve([])
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.text()).toContain('表示できる場所はありません')
    expect(page.text()).toContain('右上の更新ボタンで一覧を再確認できます。')
    expect(page.text()).toContain('ヘッダーの「旅行プラン一覧」から旅行の計画を続けられます。')
    expect(page.find('ul[aria-label="登録された場所"]').exists()).toBe(false)
    expect(page.findAllComponents(RouterLinkStub)).toHaveLength(0)
    expect(notifications.error).toHaveBeenCalledOnce()

    // 成功0件の data が残っていても、再取得中の snapshot を Empty と表示しない。
    const populated = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockReturnValueOnce(populated.promise)
    await findButton(page, '場所の一覧を更新').trigger('click')
    await flushPromises()
    expect(page.text()).not.toContain('表示できる場所はありません')
    expect(findButton(page, '場所の一覧を更新').element.disabled).toBe(true)

    populated.resolve(places)
    await flushPromises()
    expect(page.text()).not.toContain('表示できる場所はありません')
    expect(page.get('ul[aria-label="登録された場所"]').findAll('li')).toHaveLength(2)
    for (const place of places) {
      expect(page.text()).toContain(place.name)
    }
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(findButton(page, '場所の一覧を更新').element.disabled).toBe(false)
  })

  it('候補 Query Pending は単一 Overlay と追加 guard で停止し、Find 成功の表示を保つ', async () => {
    const pending = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockImplementationOnce(() => pending.promise)
    const page = mountPage(DetailPage)
    await flushPromises()
    expect(page.get('.loading-overlay__content').attributes('aria-busy')).toBe('true')
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(page.get('.visit-form fieldset').attributes('disabled')).toBeDefined()
    await page.get('.visit-form').trigger('submit')
    expect(visitRepository.add).not.toHaveBeenCalled()
    pending.resolve(places)
    await flushPromises()
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)
  })

  it('Detail の候補 failure は Find 成功の0件表示を保ち、候補 Retry だけで復旧する', async () => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private failure'))
    const page = mountPage(DetailPage)
    await flushPromises()
    expect(page.get('[role="alert"]').text()).not.toContain('private failure')
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)
    await findButton(page, '場所をもう一度読み込む').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(placeRepository.list).toHaveBeenCalledTimes(2)
    expect(repository.find).toHaveBeenCalledOnce()
    expect(visitRepository.list).not.toHaveBeenCalled()
  })

  it('候補 PlaceList が失敗しても Find の登録済み Visit を表示・削除できる', async () => {
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('private candidates failure'))
    const page = mountPage(DetailPage)
    await flushPromises()
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    expect(page.get('.visit-form fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '訪問予定に追加').element.disabled).toBe(true)
    expect(page.get<HTMLButtonElement>('[aria-label="清水寺を訪問予定から削除"]').element.disabled).toBe(false)

    await page.get('[aria-label="清水寺を訪問予定から削除"]').trigger('click')
    await flushPromises()
    expect(visitRepository.remove).toHaveBeenCalledExactlyOnceWith(stored.id, places[0]!.id)
    expect(page.text()).toContain('訪問予定はまだありません')
    expect(page.get('[role="alert"]').text()).toContain('追加候補')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('訪問予定から削除しました。')
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(placeRepository.list).toHaveBeenCalledOnce()

    await findButton(page, '場所をもう一度読み込む').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(placeRepository.list).toHaveBeenCalledTimes(2)
  })

  it('Detail の Primary の訪問追加は完了ごとに Toast と Plan refresh を行う', async () => {
    const page = mountPage(DetailPage)
    await flushPromises()
    const add = page.getComponent(TravelPlanVisits).getComponent(Button)
    expect(add.props('variant')).toBe(ButtonVariant.Primary)
    expect(add.attributes('type')).toBe('submit')
    expect(page.text()).toContain('追加・削除は、訪問予定にすぐ反映されます。')
    for (const place of places) {
      await page.get('#visit-place').setValue(place.id)
      expect(findButton(page, '訪問予定に追加').element.disabled).toBe(false)
      await page.get('.visit-form').trigger('submit')
      await flushPromises()
      expect(page.get('[aria-label="訪問予定"]').text()).toContain(place.name)
      expect(page.find(`option[value="${place.id}"]`).exists()).toBe(false)
    }
    expect(notifications.success).toHaveBeenCalledTimes(2)
    expect(notifications.success).toHaveBeenLastCalledWith('訪問予定に追加しました。')
    expect(visitRepository.list).not.toHaveBeenCalled()
    expect(placeRepository.list).toHaveBeenCalledOnce()
    expect(repository.find).toHaveBeenCalledTimes(3)
    expect(repository.update).not.toHaveBeenCalled()
    expect(page.get('#travel-plan-title').text()).toBe('初期のプラン')
  })

  it('追加中の二重送信を停止し、重複失敗では選択を残し成功通知を出さない', async () => {
    const pending = Promise.withResolvers<TravelPlanVisit>()
    vi.mocked(visitRepository.add).mockImplementationOnce(() => pending.promise)
    const page = mountPage(DetailPage)
    await flushPromises()
    await page.get('#visit-place').setValue(places[0]!.id)
    await page.get('.visit-form').trigger('submit')
    expect(page.get('.visit-form fieldset').attributes('disabled')).toBeDefined()
    await page.get('.visit-form').trigger('submit')
    expect(visitRepository.add).toHaveBeenCalledOnce()
    pending.reject(TravelPlanVisitRepositoryError.from(new HttpApiError(new Error('private duplicate'), 409)))
    await flushPromises()
    expect(lastErrorMessage()).toContain('すでに')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLSelectElement>('#visit-place').element.value).toBe(places[0]!.id)
    expect(notifications.success).not.toHaveBeenCalled()
    expect(visitRepository.list).not.toHaveBeenCalled()
  })

  it('追加成功後の refresh failure は空や成功表示へ隠さず、retry で保存済み関係を再取得する', async () => {
    const page = mountPage(DetailPage)
    await flushPromises()
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private refresh failure'))
    await page.get('#visit-place').setValue(places[0]!.id)
    await page.get('.visit-form').trigger('submit')
    await flushPromises()
    expect(notifications.success).toHaveBeenCalledOnce()
    expect(page.get('[role="alert"]').text()).not.toContain('private refresh failure')
    expect(page.text()).not.toContain('訪問予定はまだありません')
    await findButton(page, '旅行プランを更新').trigger('click')
    await flushPromises()
    expect(page.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('Place 一覧 / Detail 候補 / 各 Plan の Visit Query を別 key にし、前の failure を持ち越さない', async () => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('list failure'))
    const list = mountPage(PlacePage)
    await flushPromises()
    expect(list.find('[role="alert"]').exists()).toBe(true)
    storedVisits.set(stored.id, [{ id: TravelPlanVisitId.parse(places[0]!.id), travelPlanId: stored.id, placeId: places[0]!.id }])
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(detail.get('[aria-label="訪問予定"]').text()).toContain('清水寺')
    route.params.id = '01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af'
    const another = mountPage(DetailPage)
    await flushPromises()
    expect(another.text()).toContain('訪問予定はまだありません')
    expect(another.find('[role="alert"]').exists()).toBe(false)
    expect(queries.get('place:list')!.status.value).toBe('error')
    expect(queries.has(`travel-plan:detail:places:${stored.id}`)).toBe(true)
    expect((queries.get(`travel-plan:detail:${stored.id}`)!.data.value as TravelPlan).visits).toHaveLength(1)
    expect((queries.get(`travel-plan:detail:${route.params.id}`)!.data.value as TravelPlan).visits).toEqual([])
  })
})

describe('TravelPlan の実ページにおける取得・編集 lifecycle', () => {
  it('Detail の Plan Content は読み取り専用で、Edit と data / error を共有しない', async () => {
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(detail.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(detail.find('form.edit-form').exists()).toBe(false)
    expect(detail.find('form.visit-form').exists()).toBe(true)
    expect(detail.findAllComponents(RouterLinkStub).find(link => link.props('to').name === RouteName.TravelPlanEdit)!.props('to')).toEqual({
      name:   'travel-plan-edit',
      params: { id: '01a162e1-5b04-708d-b034-8f69ae651789' }
    })

    vi.mocked(repository.find).mockRejectedValueOnce(new Error('Edit の取得失敗'))
    const edit = mountPage(EditPage)
    await flushPromises()

    expect(edit.find('[role="alert"]').exists()).toBe(true)
    expect(detail.find('[role="alert"]').exists()).toBe(false)
    expect(detail.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(queries.get('travel-plan:detail:01a162e1-5b04-708d-b034-8f69ae651789')!.data).not.toBe(queries.get('travel-plan:edit:01a162e1-5b04-708d-b034-8f69ae651789')!.data)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('Detail の取得失敗を UiError で表示し、Retry で復旧する', async () => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private server detail'))
    const page = mountPage(DetailPage)
    await flushPromises()
    expect(page.get('[role="alert"]').text()).not.toContain('private server detail')
    expect(page.get('#travel-plan-title').text()).toBe('')

    await findButton(page, '旅行プランを更新').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(repository.find).toHaveBeenCalledTimes(2)
  })

  it('ID が異なる Page instance は前の Detail の error を再利用しない', async () => {
    route.params.id = '00000000-0000-7000-8000-000000000099'
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('missing plan'))
    const missing = mountPage(DetailPage)
    await flushPromises()
    expect(missing.find('[role="alert"]').exists()).toBe(true)

    route.params.id = '01a162e1-5b04-708d-b034-8f69ae651789'
    const found = mountPage(DetailPage)
    await flushPromises()
    expect(found.find('[role="alert"]').exists()).toBe(false)
    expect(found.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(queries.get('travel-plan:detail:00000000-0000-7000-8000-000000000099')!.status.value).toBe('error')
    expect(repository.find).toHaveBeenNthCalledWith(1, TravelPlanId.parse('00000000-0000-7000-8000-000000000099'))
    expect(repository.find).toHaveBeenNthCalledWith(2, TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'))
  })

  it('Detail の Edit / Budget Link は検証済み ID を named route params に渡す', async () => {
    const detail = mountPage(DetailPage)
    await flushPromises()

    const routes = detail.findAllComponents(RouterLinkStub).map(link => link.props('to'))
    expect(routes).toContainEqual({ name: RouteName.TravelPlanEdit, params: { id: stored.id } })
    expect(routes).toContainEqual({ name: RouteName.TravelPlanBudget, params: { id: stored.id } })
  })

  it('初期 Query data の undefined を blank Form に正規化し、取得 data から置換する', async () => {
    const initial = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.find).mockImplementationOnce(() => initial.promise)
    const fromPlan = vi.spyOn(TravelPlanContentForm, 'fromPlan')
    const page = mountPage(EditPage)

    // automatic execution の開始前から、Query data に依存しない入力欄が存在する。
    expect(queries.get('travel-plan:edit:01a162e1-5b04-708d-b034-8f69ae651789')!.data.value).toBeUndefined()
    expect(fromPlan).toHaveBeenCalledWith(undefined)
    for (const selector of [
      '#edit-plan-title',
      '#edit-destination',
      '#edit-start-date',
      '#edit-end-date',
      '#edit-description',
    ]) {
      expect(page.get<HTMLInputElement | HTMLTextAreaElement>(selector).element.value).toBe('')
    }
    expect(page.findAll('.edit-form__highlight')).toHaveLength(0)
    expect(page.text()).toContain('ハイライトはありません。')
    expect(page.findAll('button').some(button => button.text() === '編集内容を破棄する')).toBe(false)
    expect(queries.get('travel-plan:edit:01a162e1-5b04-708d-b034-8f69ae651789')!.status.value).toBe('idle')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)

    // idle では busy が false でも、source が未取得なので直接 submit を受け付けない。
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    await flushPromises()
    expect(queries.get('travel-plan:edit:01a162e1-5b04-708d-b034-8f69ae651789')!.pending.value).toBe(true)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    expect(page.text()).toContain('旅行プランを読み込んでいます…')

    // disabled button を経由しない submit でも、取得中の Command は開始しない。
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    stored = TravelPlan.create({ ...stored, description: '取得した補足説明' })
    initial.resolve(TravelPlan.createWithPlaces({ ...stored, visits: [] }))
    await flushPromises()

    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Kansai])
    expect(page.get<HTMLInputElement>('#edit-start-date').element.value).toBe('2026-11-01')
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe('2026-11-03')
    expect(page.get<HTMLTextAreaElement>('#edit-description').element.value).toBe('取得した補足説明')
    expect(page.get<HTMLInputElement>('#edit-highlight-0').element.value).toBe('景色を楽しむ')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
  })

  it('初回取得失敗では blank Form の入力・保存を停止し、Retry 成功 data から置換する', async () => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('初回の取得失敗'))
    const page = mountPage(EditPage)
    await flushPromises()

    const query = queries.get('travel-plan:edit:01a162e1-5b04-708d-b034-8f69ae651789')!
    expect(query.status.value).toBe('error')
    expect(query.data.value).toBeUndefined()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('')
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([])
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
    expect(findButton(page, 'もう一度読み込む').element.disabled).toBe(false)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)

    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
    expect(findButton(page, 'もう一度読み込む').element.disabled).toBe(false)

    const recovery = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.find).mockImplementationOnce(() => recovery.promise)
    await findButton(page, 'もう一度読み込む').trigger('click')

    expect(query.pending.value).toBe(true)
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    recovery.resolve(TravelPlan.createWithPlaces({ ...stored, visits: [] }))
    await flushPromises()
    expect(query.status.value).toBe('success')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
    expect(page.getComponent(DestinationRegionPicker).props('modelValue')).toEqual([RegionId.Kansai])
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('保存成功は Toast と Detail 遷移を実行し、遷移中も二重保存せず Edit Query を再取得しない', async () => {
    const navigation = Promise.withResolvers<void>()
    vi.mocked(navigateTo).mockReturnValueOnce(navigation.promise)
    const page = mountPage(EditPage)
    await flushPromises()

    await page.get('#edit-plan-title').setValue('保存したプラン')
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()

    expect(stored.title).toBe('保存したプラン')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({
      name:   'travel-plan-detail',
      params: { id: stored.id },
    })
    expect(repository.find).toHaveBeenCalledOnce()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(page.get<HTMLSelectElement>('#visit-place').element.disabled).toBe(true)
    expect(findButton(page, '保存中').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    await findButton(page, '訪問予定に追加').trigger('click')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(visitRepository.add).not.toHaveBeenCalled()
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')

    navigation.resolve()
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(repository.update).toHaveBeenCalledOnce()
    expect(repository.find).toHaveBeenCalledOnce()
  })

  it('保存成功後の Detail 取得失敗は保存を再送せず、Detail の Retry で復旧する', async () => {
    const edit = mountPage(EditPage)
    await flushPromises()
    await edit.get('#edit-plan-title').setValue('保存したプラン')
    await edit.get('form.edit-form').trigger('submit')
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith({
      name:   'travel-plan-detail',
      params: { id: stored.id },
    })

    // navigateTo は stub。遷移先 Page の取得と Retry を個別に mount して検証する。
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private destination GET failure'))
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(detail.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
    expect(detail.get('[role="alert"]').text()).not.toContain('private destination GET failure')
    expect(detail.get('#travel-plan-title').text()).toBe('')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(repository.find).toHaveBeenCalledTimes(2)

    await findButton(detail, '旅行プランを更新').trigger('click')
    await flushPromises()
    expect(detail.find('[role="alert"]').exists()).toBe(false)
    expect(detail.get('#travel-plan-title').text()).toBe('保存したプラン')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(repository.find).toHaveBeenCalledTimes(3)
    expect(repository.update).toHaveBeenCalledOnce()
  })

  it('無効な Form は編集でき、修正後は保存できる（dirty は条件にしない）', async () => {
    const page = mountPage(EditPage)
    await flushPromises()
    expect(findButton(page, '保存する').element.disabled).toBe(false)

    await page.get('#edit-plan-title').setValue('   ')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    await page.get('#edit-plan-title').setValue('修正したプラン')
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledOnce()
    expect(stored.title).toBe('修正したプラン')
  })

  it('Command pending 中は二重 submit を抑止し、Update failure 後は Form を保持して再保存できる', async () => {
    const page = mountPage(EditPage)
    await flushPromises()
    await page.get('#edit-plan-title').setValue('保存したいプラン')
    const update = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(repository.update).mockImplementationOnce(() => update.promise)
    await page.get('form.edit-form').trigger('submit')

    expect(findButton(page, '保存中').element.disabled).toBe(true)
    expect(page.findAll('dialog').some(dialog => dialog.element.open)).toBe(true)
    expect(page.get('dialog').text()).toBe(LoadingLabel.TravelPlanSave)
    expect(page.get('.loading-overlay__content').attributes('inert')).toBeDefined()
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(repository.find).toHaveBeenCalledOnce()

    update.reject(new Error('Update failed'))
    await flushPromises()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したいプラン')
    expect(lastErrorMessage()).toContain('旅行プランの保存に失敗しました。')
    expect(page.findAll('dialog').some(dialog => dialog.element.open)).toBe(false)
    expect(notifications.success).not.toHaveBeenCalled()
    expect(navigateTo).not.toHaveBeenCalled()
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    expect(page.findAll('button').some(button => button.text() === 'もう一度読み込む')).toBe(false)
    expect(repository.find).toHaveBeenCalledOnce()

    // invalid submit は追加通知せず、Command も開始しない。
    await page.get('#edit-plan-title').setValue('')
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(notifications.error).toHaveBeenCalledOnce()

    await page.get('#edit-plan-title').setValue('保存したいプラン')
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledTimes(2)
    expect(repository.find).toHaveBeenCalledOnce()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
  })

  it.each([
    {
      selector:  '#edit-start-date',
      value:     '2026-11-05',
      startDate: '2026-11-03',
      endDate:   '2026-11-05',
    },
    {
      selector:  '#edit-end-date',
      value:     '2026-10-30',
      startDate: '2026-10-30',
      endDate:   '2026-11-01',
    },
  ])('$selector の最新 v-model 値を change で交換し、確定前の直接 submit は抑止する', async (dates) => {
    const page = mountPage(EditPage)
    await flushPromises()
    const input = page.get<HTMLInputElement>(dates.selector)
    input.element.value = dates.value
    await input.trigger('input')
    expect(input.element.value).toBe(dates.value)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    await input.trigger('change')
    expect(page.get<HTMLInputElement>('#edit-start-date').element.value).toBe(dates.startDate)
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe(dates.endDate)
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledOnce()
    expect(stored.startDate).toBe(dates.startDate)
    expect(stored.endDate).toBe(dates.endDate)
  })

  it('逆転した取得値は表示して保存を止め、他項目が invalid でも日付の change で交換する', async () => {
    stored = TravelPlan.create({ ...stored, startDate: '2026-11-03', endDate: '2026-11-01' })
    const page = mountPage(EditPage)
    await flushPromises()
    expect(page.get<HTMLInputElement>('#edit-start-date').element.value).toBe('2026-11-03')
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe('2026-11-01')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    await page.get('#edit-plan-title').setValue('')
    await page.get('#edit-start-date').setValue('2026-11-05')
    expect(page.get<HTMLInputElement>('#edit-start-date').element.value).toBe('2026-11-01')
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe('2026-11-05')
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('')
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    await page.get('#edit-plan-title').setValue('修正したプラン')
    expect(findButton(page, '保存する').element.disabled).toBe(false)
  })

  it.each([
    {
      selector:  '#edit-start-date',
      value:     '2026-11-03',
      startDate: '2026-11-03',
      endDate:   '2026-11-03',
      valid:     true,
    },
    {
      selector:  '#edit-end-date',
      value:     '2026-11-02',
      startDate: '2026-11-01',
      endDate:   '2026-11-02',
      valid:     true,
    },
    {
      selector:  '#edit-start-date',
      value:     '',
      startDate: '',
      endDate:   '2026-11-03',
      valid:     false,
    },
    {
      selector:  '#edit-end-date',
      value:     '',
      startDate: '2026-11-01',
      endDate:   '',
      valid:     true,
    },
    {
      selector:  '#edit-end-date',
      value:     'invalid',
      startDate: '2026-11-01',
      endDate:   '',
      valid:     true,
    },
  ])('同日・昇順・空欄・不正な入力 $selector = $value を change で交換しない', async (dates) => {
    const page = mountPage(EditPage)
    await flushPromises()
    await page.get(dates.selector).setValue(dates.value)
    expect(page.get<HTMLInputElement>('#edit-start-date').element.value).toBe(dates.startDate)
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe(dates.endDate)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(!dates.valid)
    if (!dates.valid) {
      await page.get('form.edit-form').trigger('submit')
      expect(repository.update).not.toHaveBeenCalled()
    }
  })

  it('Edit で帰着日を消去して保存し、詳細を再取得して未定を表示する', async () => {
    const page = mountPage(EditPage)
    await flushPromises()
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe('2026-11-03')
    await page.get('#edit-end-date').setValue('')
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()

    expect(stored).toHaveProperty('endDate', undefined)
    const detail = mountPage(DetailPage)
    await flushPromises()
    const dates = detail.get('.travel-plan-details__dates')
    expect(dates.findAll('dd').map(date => date.text())).toEqual(['2026-11-01', '未定'])
  })
})


describe('行削除後の Keyboard Focus と Pointer 非奪取', () => {
  const focusPlaces: readonly Place[] = [
    ...places,
    { id: PlaceId.parse('01a16700-0000-7000-8000-000000000003'), name: '地中美術館', locality: '香川県直島町', regionId: RegionId.Shikoku },
  ]
  const flows = [
    { label: 'Create Highlight', component: CreatePage, kind: 'highlight', mode: 'create' },
    { label: 'Edit Highlight', component: EditPage, kind: 'highlight', mode: 'edit' },
    { label: 'Create Visit', component: CreatePage, kind: 'visit', mode: 'create' },
    { label: 'Edit Visit', component: EditPage, kind: 'visit', mode: 'edit' },
    { label: 'Detail Visit', component: DetailPage, kind: 'visit', mode: 'detail' },
  ] as const
  type RemovalFlow = typeof flows[number]

  function currentDetails(): TravelPlanWithPlaces {
    return TravelPlan.createWithPlaces({
      ...stored,
      visits: (storedVisits.get(stored.id) ?? []).map(visit => ({
        ...visit, place: focusPlaces.find(place => place.id === visit.placeId)!,
      })),
    })
  }

  async function mountRemovalPage(flow: RemovalFlow, count: number, candidateState?: 'failure' | 'empty') {

    const highlights = Array.from({ length: count }, (_, index) => `未保存ハイライト ${index + 1}`)
    if (candidateState === 'failure') {
      vi.mocked(placeRepository.list).mockRejectedValue(new Error('private candidate failure'))
    }
    else {
      vi.mocked(placeRepository.list).mockResolvedValue(candidateState === 'empty' ? [] : focusPlaces)
    }
    vi.mocked(repository.find).mockImplementation(async () => currentDetails())
    if (flow.kind === 'highlight') {
      stored = TravelPlan.create({ ...stored, highlights })
    }
    else if (flow.mode !== 'create') {
      storedVisits.set(stored.id, focusPlaces.slice(0, count).map(place => ({
        id: TravelPlanVisitId.parse(place.id), travelPlanId: stored.id, placeId: place.id,
      })))
    }

    const page = mountFocusPage(flow.component)
    await flushPromises()
    if (flow.mode === 'create') {
      await fillCreate(page)
      for (let index = 0; index < count; index++) {
        if (flow.kind === 'highlight') {
          await findButton(page, 'ハイライトを追加').trigger('click')
          await page.get(`#create-highlight-${index}`).setValue(highlights[index])
        }
        else {
          await page.get('#visit-place').setValue(focusPlaces[index]!.id)
          await findButton(page, '訪問予定に追加').trigger('click')
        }
      }
    }
    if (flow.mode !== 'detail') {
      await page.get(`#${flow.mode}-plan-title`).setValue('保持する未保存タイトル')
      await page.get(`#${flow.mode}-description`).setValue('保持する未保存説明')
    }
    return { page, highlights }
  }

  function removalButtons(page: VueWrapper, kind: RemovalFlow['kind']) {
    return page.findAll<HTMLButtonElement>('.remove-item-button').filter(button => (
      kind === 'highlight'
          ? button.attributes('aria-label')?.startsWith('ハイライト ')
          : button.attributes('aria-label')?.includes('を訪問予定から削除')
    ))
  }

  it.each(flows.flatMap(flow => [
    { ...flow, position: '先頭', count: 3, index: 0 },
    { ...flow, position: '中間', count: 3, index: 1 },
    { ...flow, position: '末尾', count: 3, index: 2 },
    { ...flow, position: '唯一行', count: 1, index: 0 },
  ]))('$label / $position の削除後に次・前・追加先を選び、残る値を保持する', async (flow) => {
    const { page, highlights } = await mountRemovalPage(flow, flow.count)
    focusAndKeyboardClick(removalButtons(page, flow.kind)[flow.index]!.element)
    await flushPromises()

    const remaining = removalButtons(page, flow.kind)
    expect(remaining).toHaveLength(flow.count - 1)
    const expected = remaining[Math.min(flow.index, remaining.length - 1)]?.element
        ?? (flow.kind === 'highlight'
            ? findButton(page, 'ハイライトを追加').element
            : page.get<HTMLSelectElement>('#visit-place').element)
    expect(document.activeElement).toBe(expected)
    if (flow.kind === 'highlight') {
      const values = page.findAll<HTMLInputElement>(`input[id^="${flow.mode}-highlight-"]`)
          .map(input => input.element.value)
      expect(values).toEqual(highlights.filter((_, index) => index !== flow.index))
    }
    else {
      const list = page.find('[aria-label="訪問予定"]')
      const text = list.exists() ? list.text() : ''
      for (const [index, place] of focusPlaces.slice(0, flow.count).entries()) {
        expect(text.includes(place.name)).toBe(index !== flow.index)
      }
    }
    if (flow.mode !== 'detail') {
      expect(page.get<HTMLInputElement>(`#${flow.mode}-plan-title`).element.value).toBe('保持する未保存タイトル')
      expect(page.get<HTMLTextAreaElement>(`#${flow.mode}-description`).element.value).toBe('保持する未保存説明')
      expect(repository.create).not.toHaveBeenCalled()
      expect(repository.update).not.toHaveBeenCalled()
      expect(visitRepository.remove).not.toHaveBeenCalled()
    }
    else {
      expect(visitRepository.remove).toHaveBeenCalledOnce()
      expect(repository.find).toHaveBeenCalledTimes(2)
      expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    }
  })

  it.each(flows.flatMap(flow => [
    { ...flow, pointer: 'mouse' }, { ...flow, pointer: 'touch' }, { ...flow, pointer: 'pen' },
  ]))('$label はdetail=0でも$pointer入力からFocusを強制しない', async (flow) => {
    const { page } = await mountRemovalPage(flow, 1)
    const fallback = flow.kind === 'highlight'
        ? findButton(page, 'ハイライトを追加').element
        : page.get<HTMLSelectElement>('#visit-place').element
    const focus = vi.spyOn(fallback, 'focus')
    const remove = removalButtons(page, flow.kind)[0]!.element
    remove.focus()
    remove.dispatchEvent(new PointerEvent('click', { bubbles: true, detail: 0, pointerType: flow.pointer }))
    await flushPromises()
    expect(removalButtons(page, flow.kind)).toHaveLength(0)
    expect(focus).not.toHaveBeenCalled()
  })

  it.each(flows.filter(flow => flow.kind === 'highlight'))('$label は保存開始直後の直接dispatchでも行を削除しない', async (flow) => {
    const { page } = await mountRemovalPage(flow, 1)
    const operation = flow.mode === 'create' ? repository.create : repository.update
    const saved = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(operation).mockReturnValueOnce(saved.promise)
    const remove = removalButtons(page, 'highlight')[0]!.element
    const form = page.get<HTMLFormElement>(flow.mode === 'create' ? '.create-form' : '.edit-form').element
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    remove.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await flushPromises()
    expect(operation).toHaveBeenCalledOnce()
    expect(removalButtons(page, 'highlight')).toHaveLength(1)
    saved.resolve(currentDetails())
    await flushPromises()
  })

  it.each(flows.filter(flow => flow.kind === 'highlight'))('$label はDOM同期中の別ControlへのFocusを奪わない', async (flow) => {
    const { page } = await mountRemovalPage(flow, 1)
    const outside = document.createElement('button')
    page.element.parentElement!.append(outside)
    focusAndKeyboardClick(removalButtons(page, 'highlight')[0]!.element)
    outside.focus()
    await flushPromises()
    expect(removalButtons(page, 'highlight')).toHaveLength(0)
    expect(document.activeElement).toBe(outside)
  })

  it.each(flows.filter(flow => flow.kind === 'highlight'))('$label はDOM同期中にunmountされた後にFocusを再生しない', async (flow) => {
    const { page } = await mountRemovalPage(flow, 1)
    const outside = document.createElement('button')
    page.element.parentElement!.append(outside)
    focusAndKeyboardClick(removalButtons(page, 'highlight')[0]!.element)
    page.unmount()
    outside.focus()
    await flushPromises()
    expect(document.activeElement).toBe(outside)
  })

  it('DetailはCommand完了後もFindが未完了ならFocusを移さず、Overlay解除後に継続する', async () => {
    const flow = flows[4]
    const { page } = await mountRemovalPage(flow, 3)
    const removed = Promise.withResolvers<void>()
    const refreshed = Promise.withResolvers<TravelPlanWithPlaces>()
    vi.mocked(visitRepository.remove).mockImplementationOnce(async (planId, visitId) => {
      await removed.promise
      storedVisits.set(planId, storedVisits.get(planId)!.filter(visit => visit.id !== visitId))
    })
    vi.mocked(repository.find).mockReturnValueOnce(refreshed.promise)
    const next = removalButtons(page, 'visit')[1]!.element
    const focus = vi.spyOn(next, 'focus')
    focusAndKeyboardClick(removalButtons(page, 'visit')[0]!.element)
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    expect(repository.find).toHaveBeenCalledTimes(1)
    expect(focus).not.toHaveBeenCalled()

    removed.resolve()
    await flushPromises()
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    expect(focus).not.toHaveBeenCalled()

    refreshed.resolve(currentDetails())
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(document.activeElement).toBe(next)
    expect(visitRepository.remove).toHaveBeenCalledOnce()
  })

  it.each(['own modal', 'other control', 'other dialog'] as const)('Detailはnative close後の %s からFocusを判断する', async (focusOwner) => {
    const { page } = await mountRemovalPage(flows[4], 3)
    const removed = Promise.withResolvers<void>()
    vi.mocked(visitRepository.remove).mockImplementationOnce(async (planId, visitId) => {
      await removed.promise
      storedVisits.set(planId, storedVisits.get(planId)!.filter(visit => visit.id !== visitId))
    })
    const dialog = page.get<HTMLDialogElement>('dialog').element
    vi.spyOn(dialog, 'close').mockImplementation(() => { dialog.open = false })
    const next = removalButtons(page, 'visit')[2]!.element
    focusAndKeyboardClick(removalButtons(page, 'visit')[1]!.element)
    await flushPromises()
    expect(dialog.open).toBe(true)
    // Happy DOMではshowModalの初期Focusが発生しないため、実機と同じ位置をfixtureに与える。
    dialog.focus()
    expect(document.activeElement).toBe(dialog)

    removed.resolve()
    await flushPromises()
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(removalButtons(page, 'visit')).toHaveLength(2)
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(dialog)

    // Chromium観測と同じくnative closeの通知時点にもFocusは閉じた自Dialogに残る。
    dialog.dispatchEvent(new Event('close'))
    let expected: HTMLElement = next
    if (focusOwner !== 'own modal') {
      // 通知後に別操作へ移った場合も、判定時点のactiveElementを使用する。
      const outside = document.createElement(focusOwner === 'other dialog' ? 'dialog' : 'button')
      page.element.parentElement!.append(outside)
      if (outside instanceof HTMLDialogElement) {
        outside.tabIndex = -1
        outside.showModal()
      }
      outside.focus()
      expected = outside
    }
    await flushPromises()
    expect(document.activeElement).toBe(expected)
  })

  it('Detailの削除失敗は対象とOverlayのtrigger復帰を維持し、Findを再送しない', async () => {
    const { page } = await mountRemovalPage(flows[4], 1)
    const failed = Promise.withResolvers<void>()
    vi.mocked(visitRepository.remove).mockReturnValueOnce(failed.promise)
    const remove = removalButtons(page, 'visit')[0]!.element
    focusAndKeyboardClick(remove)
    await flushPromises()
    failed.reject(new Error('private delete failure'))
    await flushPromises()
    expect(removalButtons(page, 'visit')).toHaveLength(1)
    expect(document.activeElement).toBe(remove)
    expect(remove.disabled).toBe(false)
    expect(repository.find).toHaveBeenCalledTimes(1)
  })

  it('Detailの削除後Find失敗は、候補Selectではなく既存Plan Refreshを復旧先にする', async () => {
    const { page } = await mountRemovalPage(flows[4], 1)
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('private Find failure'))
    focusAndKeyboardClick(removalButtons(page, 'visit')[0]!.element)
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(true)
    expect(document.activeElement).toBe(findButton(page, '旅行プランを更新').element)
    expect(repository.find).toHaveBeenCalledTimes(2)
  })

  it.each(['failure', 'empty'] as const)('Detailの候補 %s では最後の削除後にRetry / 見出しを選ぶ', async (state) => {
    const { page } = await mountRemovalPage(flows[4], 1, state)
    focusAndKeyboardClick(removalButtons(page, 'visit')[0]!.element)
    await flushPromises()
    const expected = state === 'failure'
        ? findButton(page, '場所をもう一度読み込む').element
        : page.get<HTMLElement>('#visit-title').element
    expect(document.activeElement).toBe(expected)
    expect(document.activeElement).not.toBe(findButton(page, '旅行プランを更新').element)
  })
})


describe('局所 Retry 後の Keyboard Focus', () => {
  const placesRetryLabel = '場所をもう一度読み込む'
  const planRetryLabel = 'もう一度読み込む'

  it.each([
    { pageName: 'Create', component: CreatePage, title: '#create-plan-title', heading: '#visit-input-title' },
    { pageName: 'Edit', component: EditPage, title: '#edit-plan-title', heading: '#visit-input-title' },
    { pageName: 'Detail', component: DetailPage, title: undefined, heading: '#visit-title' },
  ].flatMap(page => ['available', 'empty', 'failure'].map(result => ({ ...page, result }))))(
      '$pageName の候補 Retry が $result の場合に移動先を選び、入力を保持する',
      async ({ component, title, heading, result }) => {
        vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('initial places failure'))
        const page = mountFocusPage(component)
        await flushPromises()
        if (title) {
          await page.get(title).setValue('未保存の旅行プラン')
        }

        const retry = Promise.withResolvers<readonly Place[]>()
        vi.mocked(placeRepository.list).mockReturnValueOnce(retry.promise)
        const trigger = findButton(page, placesRetryLabel).element
        focusAndKeyboardClick(trigger)
        await flushPromises()
        expect(trigger.isConnected).toBe(false)
        expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
        expect(page.find('.loading-overlay__below-header').exists()).toBe(true)

        if (result === 'failure') {
          retry.reject(new Error('places retry failure'))
        }
        else {
          retry.resolve(result === 'available' ? places : [])
        }
        await flushPromises()

        let target: HTMLElement
        if (result === 'failure') {
          const replacement = findButton(page, placesRetryLabel).element
          expect(replacement).not.toBe(trigger)
          expect(replacement.disabled).toBe(false)
          target = replacement
        }
        else {
          target = page.get<HTMLElement>(result === 'available' ? '#visit-place' : heading).element
          if (result === 'empty' && component === DetailPage) {
            expect(page.text()).toContain('追加できる場所はありません。')
          }
        }

        expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
        expect(document.activeElement).toBe(target)
        expect(placeRepository.list).toHaveBeenCalledTimes(2)
        expect(repository.find).toHaveBeenCalledTimes(component === CreatePage ? 0 : 1)
        if (title) {
          expect(page.get<HTMLInputElement>(title).element.value).toBe('未保存の旅行プラン')
        }
      },
  )

  it.each(['success', 'failure'] as const)('Edit の Plan Retry が %s なら最初の入力 / 再描画した Retry に戻る', async (result) => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('initial plan failure'))
    const page = mountFocusPage(EditPage)
    await flushPromises()
    const trigger = findButton(page, planRetryLabel).element
    if (result === 'failure') {
      vi.mocked(repository.find).mockRejectedValueOnce(new Error('plan retry failure'))
    }

    focusAndKeyboardClick(trigger)
    await flushPromises()

    if (result === 'failure') {
      const replacement = findButton(page, planRetryLabel).element
      expect(replacement).not.toBe(trigger)
      expect(document.activeElement).toBe(replacement)
    }
    else {
      const title = page.get<HTMLInputElement>('#edit-plan-title').element
      expect(title.value).toBe('初期のプラン')
      expect(title.disabled).toBe(false)
      expect(title.closest('fieldset[disabled]')).toBeNull()
      expect(document.activeElement).toBe(title)
    }
    expect(repository.find).toHaveBeenCalledTimes(2)
    expect(placeRepository.list).toHaveBeenCalledOnce()
  })

  it('Edit は候補だけ回復した場合に、操作可能な Plan Retry を継続先にする', async () => {
    vi.mocked(repository.find).mockRejectedValueOnce(new Error('plan failure'))
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('places failure'))
    const page = mountFocusPage(EditPage)
    await flushPromises()

    focusAndKeyboardClick(findButton(page, placesRetryLabel).element)
    await flushPromises()

    expect(document.activeElement).toBe(findButton(page, planRetryLabel).element)
    expect(page.find('#visit-place').exists()).toBe(false)
    expect(repository.find).toHaveBeenCalledOnce()
  })

  it.each(['retry', 'header'] as const)('Create の Retry は Header 下の Overlay 解除時に %s の Focus を尊重する', async (focusOwner) => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('initial places failure'))
    const page = mountFocusPage(CreatePage)
    await flushPromises()

    const retry = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockReturnValueOnce(retry.promise)
    const headerLink = document.createElement('a')
    headerLink.href = '/places'
    document.body.append(headerLink)
    focusAndKeyboardClick(findButton(page, placesRetryLabel).element)
    await flushPromises()
    expect(page.find('.loading-overlay__below-header').exists()).toBe(true)
    if (focusOwner === 'header') {
      headerLink.focus()
    }

    retry.resolve(places)
    await flushPromises()
    expect(page.find('.loading-overlay__below-header').exists()).toBe(false)
    const expected = focusOwner === 'retry'
        ? page.get<HTMLElement>('#visit-place').element
        : headerLink
    expect(document.activeElement).toBe(expected)
    headerLink.remove()
  })

  it('Detail の Pointer Retry は候補を取得し、Select へ追加の Focus を移さない', async () => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('initial places failure'))
    const page = mountFocusPage(DetailPage)
    await flushPromises()

    const trigger = findButton(page, placesRetryLabel).element
    trigger.focus()
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await flushPromises()

    const select = page.get<HTMLSelectElement>('#visit-place').element
    expect(select.disabled).toBe(false)
    expect(select.closest('fieldset[disabled]')).toBeNull()
    expect(select.options).toHaveLength(places.length + 1)
    expect(document.activeElement).not.toBe(select)
    expect(placeRepository.list).toHaveBeenCalledTimes(2)
  })

  it('Create の Retry が解決する前に離脱した場合は、次の画面の操作を奪わない', async () => {
    vi.mocked(placeRepository.list).mockRejectedValueOnce(new Error('initial places failure'))
    const page = mountFocusPage(CreatePage)
    await flushPromises()

    const retry = Promise.withResolvers<readonly Place[]>()
    vi.mocked(placeRepository.list).mockReturnValueOnce(retry.promise)
    focusAndKeyboardClick(findButton(page, placesRetryLabel).element)
    await flushPromises()
    const host = page.element.parentElement!
    page.unmount()
    const nextPageControl = document.createElement('button')
    host.append(nextPageControl)
    nextPageControl.focus()

    retry.resolve(places)
    await flushPromises()
    expect(document.activeElement).toBe(nextPageControl)
  })
})
