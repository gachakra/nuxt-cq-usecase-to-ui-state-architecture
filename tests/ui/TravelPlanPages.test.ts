// @vitest-environment happy-dom
import { useAsyncData } from '#imports'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { App, Component, ComputedRef, ShallowRef } from 'vue'

import { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanEditForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanEditForm'
import { registerTravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/providers/travelPlanRepository'
import { Loggers } from '~/support/Logging/Loggers'
import OverviewPage from '~/ui/pages/index.vue'
import EditPage from '~/ui/pages/travel-plan/edit.vue'

interface TestAsyncDataState {

  readonly data: ShallowRef<unknown>

  readonly error: ShallowRef<Error | undefined>

  readonly status: ShallowRef<'idle' | 'pending' | 'success' | 'error'>

  readonly pending: ComputedRef<boolean>

  clear(): void

  execute(): Promise<void>

  refresh(): Promise<void>
}

const { queries } = vi.hoisted(() => ({
  queries: new Map<string, TestAsyncDataState>(),
}))

// 同じ Nuxt app 内の Query cache を代替する。same key は failure / data を含む state を再利用する。
// 初回の automatic execution と Nuxt の data / error / status 更新順も再現し、実ページを観測する。
vi.mock('#imports', async () => {
  const { computed, shallowRef } = await import('vue')

  return {
    $fetch: vi.fn(),
    useHead: vi.fn(),
    useAsyncData: vi.fn((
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
      const execute = async () => {
        status.value = 'pending'

        try {
          data.value = await handler()
          error.value = undefined
          status.value = 'success'
        }
        catch (thrown) {
          error.value = thrown as Error
          data.value = undefined
          status.value = 'error'
        }
      }
      const state: TestAsyncDataState = {
        clear() {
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
const pages: VueWrapper[] = []

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(Loggers, 'error').mockImplementation(() => undefined)
  vi.spyOn(Loggers, 'debug').mockImplementation(() => undefined)
  queries.clear()
  stored = TravelPlan.new({
    destination: '京都',
    endDate: '2026-11-03',
    highlights: ['景色を楽しむ'],
    id: TravelPlanId.parse('demo'),
    startDate: '2026-11-01',
    status: TravelPlanStatus.Draft,
    title: TravelPlanTitle.parse('初期のプラン'),
  })
  repository = {
    findById: vi.fn(async () => TravelPlan.copy(stored, {})),
    rename: vi.fn(async (_id, title) => {
      stored = TravelPlan.copy(stored, { title })
      return TravelPlan.copy(stored, {})
    }),
    update: vi.fn(async (_id, information) => {
      stored = TravelPlan.copy(stored, information)
      return TravelPlan.copy(stored, {})
    }),
  }
})

afterEach(() => {
  for (const page of pages.splice(0)) {
    page.unmount()
  }
  queries.clear()
  vi.restoreAllMocks()
})

function mountPage(page: Component): VueWrapper {

  const wrapper = mount(page, {
    global: {
      plugins: [{
        install(app: App) {
          registerTravelPlanRepository(
            app,
            {},
            repository,
          )
        },
      }],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  pages.push(wrapper)
  return wrapper
}

function findButton(page: VueWrapper, label: string) {

  const button = page.findAll<HTMLButtonElement>('button').find(candidate => candidate.text() === label)
  expect(button, `Button: ${label}`).toBeDefined()
  return button!
}

describe('TravelPlan の実ページにおける取得・編集 lifecycle', () => {
  it('初期 Query data の undefined を blank Form に正規化し、取得 data から置換する', async () => {
    const initial = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => initial.promise)
    const fromTravelPlan = vi.spyOn(TravelPlanEditForm, 'fromTravelPlan')
    const page = mountPage(EditPage)

    // automatic execution の開始前から、Query data に依存しない入力欄が存在する。
    expect(queries.get('travel-plan:edit:demo')!.data.value).toBeUndefined()
    expect(fromTravelPlan).toHaveBeenCalledWith(undefined)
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

    await flushPromises()
    expect(queries.get('travel-plan:edit:demo')!.pending.value).toBe(true)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    expect(page.text()).toContain('旅行プランを読み込んでいます…')

    // disabled button を経由しない submit でも、取得中の Command は開始しない。
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    stored = TravelPlan.copy(stored, { description: '取得した補足説明' })
    initial.resolve(TravelPlan.copy(stored, {}))
    await flushPromises()

    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
    expect(page.get<HTMLInputElement>('#edit-destination').element.value).toBe('京都')
    expect(page.get<HTMLInputElement>('#edit-start-date').element.value).toBe('2026-11-01')
    expect(page.get<HTMLInputElement>('#edit-end-date').element.value).toBe('2026-11-03')
    expect(page.get<HTMLTextAreaElement>('#edit-description').element.value).toBe('取得した補足説明')
    expect(page.get<HTMLInputElement>('#edit-highlight-0').element.value).toBe('景色を楽しむ')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
  })

  it('初回取得失敗でも blank Form を表示し、再取得中の入力を保持して成功 data から置換する', async () => {
    vi.mocked(repository.findById).mockRejectedValueOnce(new Error('初回の取得失敗'))
    const page = mountPage(EditPage)
    await flushPromises()

    const query = queries.get('travel-plan:edit:demo')!
    expect(query.status.value).toBe('error')
    expect(query.data.value).toBeUndefined()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('')
    expect(page.get<HTMLInputElement>('#edit-destination').element.value).toBe('')
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
    expect(findButton(page, 'もう一度読み込む').element.disabled).toBe(false)

    await page.get('#edit-plan-title').setValue('初回失敗後の未保存入力')
    const recovery = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => recovery.promise)
    await findButton(page, 'もう一度読み込む').trigger('click')

    expect(query.pending.value).toBe(true)
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初回失敗後の未保存入力')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()

    recovery.resolve(TravelPlan.copy(stored, {}))
    await flushPromises()
    expect(query.status.value).toBe('success')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
    expect(page.get<HTMLInputElement>('#edit-destination').element.value).toBe('京都')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(repository.findById).toHaveBeenCalledTimes(2)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('保存後の再取得失敗では Form と feedback・再取得導線を維持して復旧する', async () => {
    const page = mountPage(EditPage)
    await flushPromises()

    const query = queries.get('travel-plan:edit:demo')!
    await page.get('#edit-plan-title').setValue('保存したプラン')
    vi.mocked(repository.findById).mockRejectedValueOnce(new Error('一時的な取得失敗'))
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()

    expect(query.status.value).toBe('error')
    expect(query.data.value).toBeUndefined()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したプラン')
    const failureMessage = page.get('[role="alert"]').text()
    expect(failureMessage).toContain('旅行プランの読み込みに失敗しました。')
    expect(findButton(page, 'もう一度読み込む').element.disabled).toBe(false)

    await page.get('#edit-plan-title').setValue('再取得失敗中の未保存入力')
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('再取得失敗中の未保存入力')
    expect(page.get('[role="alert"]').text()).toBe(failureMessage)
    expect(findButton(page, 'もう一度読み込む').exists()).toBe(true)
    expect(repository.findById).toHaveBeenCalledTimes(2)

    const recovery = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => recovery.promise)
    await findButton(page, 'もう一度読み込む').trigger('click')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(query.pending.value).toBe(true)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('再取得失敗中の未保存入力')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()

    stored = TravelPlan.copy(stored, { title: TravelPlanTitle.parse('再取得した最新のプラン') })
    recovery.resolve(TravelPlan.copy(stored, {}))
    await flushPromises()
    expect(query.status.value).toBe('success')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('再取得した最新のプラン')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()

    await page.get('#edit-plan-title').setValue('復旧後の未保存入力')
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('復旧後の未保存入力')
    expect(page.findAll('button').some(button => button.text() === '編集内容を破棄する')).toBe(false)
    expect(repository.findById).toHaveBeenCalledTimes(3)
    expect(repository.update).toHaveBeenCalledOnce()
  })

  it('overview の failure state を edit に持ち込まず、独立した Query で Form を初期化する', async () => {
    vi.mocked(repository.findById).mockRejectedValueOnce(new Error('overview の取得失敗'))
    const overview = mountPage(OverviewPage)
    await flushPromises()
    expect(overview.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
    expect(queries.get('travel-plan:overview:demo')!.status.value).toBe('error')

    const edit = mountPage(EditPage)
    await flushPromises()
    expect(edit.find('[role="alert"]').exists()).toBe(false)
    expect(edit.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
    expect(queries.get('travel-plan:overview:demo')!.status.value).toBe('error')
    expect(queries.get('travel-plan:edit:demo')!.status.value).toBe('success')
    expect(repository.findById).toHaveBeenCalledTimes(2)
    expect(useAsyncData).toHaveBeenNthCalledWith(
      1,
      'travel-plan:overview:demo',
      expect.any(Function),
      expect.objectContaining({ immediate: true }),
    )
    expect(useAsyncData).toHaveBeenNthCalledWith(
      2,
      'travel-plan:edit:demo',
      expect.any(Function),
      expect.objectContaining({ immediate: true }),
    )
  })

  it('overview で Rename した後、edit 入場時に最新値を取得して Form を構築する', async () => {
    const overview = mountPage(OverviewPage)
    await flushPromises()
    await overview.get('#plan-title').setValue('Rename 後のプラン')
    await overview.get('form.rename-form').trigger('submit')
    await flushPromises()
    expect(repository.rename).toHaveBeenCalledOnce()
    expect(repository.findById).toHaveBeenCalledTimes(2)

    const edit = mountPage(EditPage)
    await flushPromises()
    expect(repository.findById).toHaveBeenCalledTimes(3)
    expect(edit.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('Rename 後のプラン')
    expect(edit.find('[role="alert"]').exists()).toBe(false)
    expect(queries.get('travel-plan:edit:demo')!.data).not.toBe(queries.get('travel-plan:overview:demo')!.data)
  })
})
