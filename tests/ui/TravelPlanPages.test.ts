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
import DetailPage from '~/ui/pages/travel-plans/[id]/index.vue'
import EditPage from '~/ui/pages/travel-plans/[id]/edit.vue'
import { Toast } from '~/ui/feedback/Toast'

interface TestAsyncDataState {

  readonly data: ShallowRef<unknown>

  readonly error: ShallowRef<Error | undefined>

  readonly status: ShallowRef<'idle' | 'pending' | 'success' | 'error'>

  readonly pending: ComputedRef<boolean>

  clear(): void

  execute(): Promise<void>

  refresh(): Promise<void>
}

const { queries, route } = vi.hoisted(() => ({
  route: { params: { id: 'demo' } },
  queries: new Map<string, TestAsyncDataState>(),
}))

// 同じ Nuxt app 内の Query cache を代替する。same key は failure / data を含む state を再利用する。
// 初回取得と data / error / status の更新順を再現するが、scope 破棄時の cache purge は再現しない。
// SPA 再訪・SSR / hydration の freshness は production build の実ブラウザで別途検証する。
vi.mock('#imports', async () => {
  const { computed, shallowRef } = await import('vue')

  return {
    $fetch: vi.fn(),
    useHead: vi.fn(),
    definePageMeta: vi.fn(),
    useRoute: () => route,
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
const notifications: Toast = { success: vi.fn(), error: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(Loggers, 'error').mockImplementation(() => undefined)
  vi.spyOn(Loggers, 'debug').mockImplementation(() => undefined)
  queries.clear()
  route.params.id = 'demo'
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
          Toast.register(app, notifications)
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
  it('Detail は読み取り専用で、Edit と data / error を共有しない', async () => {
    const detail = mountPage(DetailPage)
    await flushPromises()
    expect(detail.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(detail.find('form').exists()).toBe(false)
    expect(detail.getComponent(RouterLinkStub).props('to')).toBe('/')
    expect(detail.findAllComponents(RouterLinkStub)[1]!.props('to')).toBe('/travel-plans/demo/edit')

    vi.mocked(repository.findById).mockRejectedValueOnce(new Error('Edit の取得失敗'))
    const edit = mountPage(EditPage)
    await flushPromises()

    expect(edit.find('[role="alert"]').exists()).toBe(true)
    expect(detail.find('[role="alert"]').exists()).toBe(false)
    expect(detail.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(queries.get('travel-plan:detail:demo')!.data).not.toBe(queries.get('travel-plan:edit:demo')!.data)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('Detail の取得失敗を UiError で表示し、Retry で復旧する', async () => {
    vi.mocked(repository.findById).mockRejectedValueOnce(new Error('private server detail'))
    const page = mountPage(DetailPage)
    await flushPromises()
    expect(page.get('[role="alert"]').text()).not.toContain('private server detail')
    expect(page.find('#travel-plan-title').exists()).toBe(false)

    await findButton(page, 'もう一度読み込む').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(repository.findById).toHaveBeenCalledTimes(2)
  })

  it('ID が異なる Page instance は前の Detail の error を再利用しない', async () => {
    route.params.id = 'missing'
    vi.mocked(repository.findById).mockRejectedValueOnce(new Error('missing plan'))
    const missing = mountPage(DetailPage)
    await flushPromises()
    expect(missing.find('[role="alert"]').exists()).toBe(true)

    route.params.id = 'demo'
    const found = mountPage(DetailPage)
    await flushPromises()
    expect(found.find('[role="alert"]').exists()).toBe(false)
    expect(found.get('#travel-plan-title').text()).toBe('初期のプラン')
    expect(queries.get('travel-plan:detail:missing')!.status.value).toBe('error')
    expect(repository.findById).toHaveBeenNthCalledWith(1, TravelPlanId.parse('missing'))
    expect(repository.findById).toHaveBeenNthCalledWith(2, TravelPlanId.parse('demo'))
  })

  it('Detail / Edit のリンクで ID 内の予約文字を encode する', async () => {
    route.params.id = 'demo?other'
    stored = TravelPlan.new({ ...stored, id: TravelPlanId.parse(route.params.id) })
    const detail = mountPage(DetailPage)
    const edit = mountPage(EditPage)
    await flushPromises()
    expect(detail.findAllComponents(RouterLinkStub)[1]!.props('to')).toBe('/travel-plans/demo%3Fother/edit')
    expect(edit.getComponent(RouterLinkStub).props('to')).toBe('/travel-plans/demo%3Fother')
  })

  it('初期 Query data の undefined を blank Form に正規化し、取得 data から置換する', async () => {
    const initial = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => initial.promise)
    const fromPlan = vi.spyOn(TravelPlanEditForm, 'fromPlan')
    const page = mountPage(EditPage)

    // automatic execution の開始前から、Query data に依存しない入力欄が存在する。
    expect(queries.get('travel-plan:edit:demo')!.data.value).toBeUndefined()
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
    expect(queries.get('travel-plan:edit:demo')!.status.value).toBe('idle')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)

    // idle では busy が false でも、source が未取得なので直接 submit を受け付けない。
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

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

  it('初回取得失敗では blank Form の入力・保存を停止し、Retry 成功 data から置換する', async () => {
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
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)

    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの読み込みに失敗しました。')
    expect(findButton(page, 'もう一度読み込む').element.disabled).toBe(false)

    const recovery = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => recovery.promise)
    await findButton(page, 'もう一度読み込む').trigger('click')

    expect(query.pending.value).toBe(true)
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).not.toHaveBeenCalled()

    recovery.resolve(TravelPlan.copy(stored, {}))
    await flushPromises()
    expect(query.status.value).toBe('success')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('初期のプラン')
    expect(page.get<HTMLInputElement>('#edit-destination').element.value).toBe('京都')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    expect(repository.findById).toHaveBeenCalledTimes(2)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('保存後の再取得失敗では Form と feedback・再取得導線を維持して復旧する', async () => {
    const page = mountPage(EditPage)
    await flushPromises()

    const query = queries.get('travel-plan:edit:demo')!
    await page.get('#edit-plan-title').setValue('保存したプラン')
    const refresh = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => refresh.promise)
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()

    // Update success と GET pending は別 lifecycle。retained data があっても編集・保存を止める。
    expect(query.status.value).toBe('pending')
    expect(query.data.value).toBeDefined()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したプラン')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')

    refresh.reject(new Error('一時的な取得失敗'))
    await flushPromises()
    expect(query.status.value).toBe('error')
    expect(query.data.value).toBeUndefined()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したプラン')
    const failureMessage = page.get('[role="alert"]').text()
    expect(failureMessage).toContain('旅行プランの読み込みに失敗しました。')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(findButton(page, 'もう一度読み込む').element.disabled).toBe(false)
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)

    await page.get('form.edit-form').trigger('submit')
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したプラン')
    expect(page.get('[role="alert"]').text()).toBe(failureMessage)
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    expect(findButton(page, 'もう一度読み込む').exists()).toBe(true)
    expect(repository.findById).toHaveBeenCalledTimes(2)

    const recovery = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.findById).mockImplementationOnce(() => recovery.promise)
    await findButton(page, 'もう一度読み込む').trigger('click')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(query.pending.value).toBe(true)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したプラン')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    expect(findButton(page, '保存する').element.disabled).toBe(true)
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()

    stored = TravelPlan.copy(stored, { title: TravelPlanTitle.parse('再取得した最新のプラン') })
    recovery.resolve(TravelPlan.copy(stored, {}))
    await flushPromises()
    expect(query.status.value).toBe('success')
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('再取得した最新のプラン')
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)

    await page.get('#edit-plan-title').setValue('復旧後の未保存入力')
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('復旧後の未保存入力')
    expect(page.findAll('button').some(button => button.text() === '編集内容を破棄する')).toBe(false)
    expect(repository.findById).toHaveBeenCalledTimes(3)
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
    const update = Promise.withResolvers<TravelPlan>()
    vi.mocked(repository.update).mockImplementationOnce(() => update.promise)
    await page.get('form.edit-form').trigger('submit')

    expect(findButton(page, '保存中').element.disabled).toBe(true)
    expect(page.findAll('dialog').some(dialog => dialog.element.open)).toBe(true)
    expect(page.get('.loading-overlay__content').attributes('inert')).toBeDefined()
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeDefined()
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(repository.findById).toHaveBeenCalledOnce()

    update.reject(new Error('Update failed'))
    await flushPromises()
    expect(page.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('保存したいプラン')
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの保存に失敗しました。')
    expect(page.findAll('dialog').some(dialog => dialog.element.open)).toBe(false)
    expect(notifications.success).not.toHaveBeenCalled()
    expect(page.get('form.edit-form > fieldset').attributes('disabled')).toBeUndefined()
    expect(findButton(page, '保存する').element.disabled).toBe(false)
    expect(page.findAll('button').some(button => button.text() === 'もう一度読み込む')).toBe(false)
    expect(repository.findById).toHaveBeenCalledOnce()

    // invalid submit は既存の failure feedback を消さず、Command も開始しない。
    await page.get('#edit-plan-title').setValue('')
    await page.get('form.edit-form').trigger('submit')
    expect(repository.update).toHaveBeenCalledOnce()
    expect(page.get('[role="alert"]').text()).toContain('旅行プランの保存に失敗しました。')

    await page.get('#edit-plan-title').setValue('保存したいプラン')
    await page.get('form.edit-form').trigger('submit')
    await flushPromises()
    expect(repository.update).toHaveBeenCalledTimes(2)
    expect(repository.findById).toHaveBeenCalledTimes(2)
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('保存しました。')
  })

  it.each([
    {
      selector: '#edit-start-date',
      value: '2026-11-05',
      startDate: '2026-11-03',
      endDate: '2026-11-05',
    },
    {
      selector: '#edit-end-date',
      value: '2026-10-30',
      startDate: '2026-10-30',
      endDate: '2026-11-01',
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
    stored = TravelPlan.copy(stored, { startDate: '2026-11-03', endDate: '2026-11-01' })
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
      selector: '#edit-start-date',
      value: '2026-11-03',
      startDate: '2026-11-03',
      endDate: '2026-11-03',
      valid: true,
    },
    {
      selector: '#edit-end-date',
      value: '2026-11-02',
      startDate: '2026-11-01',
      endDate: '2026-11-02',
      valid: true,
    },
    {
      selector: '#edit-start-date',
      value: '',
      startDate: '',
      endDate: '2026-11-03',
      valid: false,
    },
    {
      selector: '#edit-end-date',
      value: '',
      startDate: '2026-11-01',
      endDate: '',
      valid: false,
    },
    {
      selector: '#edit-end-date',
      value: 'invalid',
      startDate: '2026-11-01',
      endDate: '',
      valid: false,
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
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('プラン名を保存しました。')
    expect(repository.findById).toHaveBeenCalledTimes(2)

    const edit = mountPage(EditPage)
    await flushPromises()
    expect(repository.findById).toHaveBeenCalledTimes(3)
    expect(edit.get<HTMLInputElement>('#edit-plan-title').element.value).toBe('Rename 後のプラン')
    expect(edit.find('[role="alert"]').exists()).toBe(false)
    expect(queries.get('travel-plan:edit:demo')!.data).not.toBe(queries.get('travel-plan:overview:demo')!.data)
  })
})
