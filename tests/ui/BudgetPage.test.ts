// @vitest-environment happy-dom
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import type { App } from 'vue'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import type { BudgetOverview } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/outputs/BudgetOverview'
import type { CostEstimate } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/entities/CostEstimate'
import { CostEstimateForm } from '~/contexts/TravelPlanner/kernel/CostEstimate/presentation/view-models/CostEstimateForm'
import { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { Money } from '~/contexts/TravelPlanner/shared/domain/Money'
import { Loggers } from '~/support/Logging/Loggers'
import BudgetPage from '~/ui/pages/travel-plans/[id]/budget.vue'
import { Toast } from '~/ui/support/feedback/Toast'

const { route, queryStates, operations } = vi.hoisted(() => ({
  route:       { params: { id: '01a162e1-5b04-708d-b034-8f69ae651789' } },
  queryStates: new Map(),
  operations:  {
    find:   vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    limit:  vi.fn(),
  },
}))

// Page の同期・入力保持を実際の Execution / watcher で検証する。
// Nuxt の HTTP abort / SSR payload reuse は模擬せず、production browser の検証と区別する。
vi.mock('#imports', async () => {
  const { computed, shallowRef } = await import('vue')

  return {
    useRoute:       () => route,
    definePageMeta: vi.fn(),
    useHead:        vi.fn(),
    useAsyncData:   vi.fn((
        key: string,
        handler: () => Promise<unknown>,
        options: { immediate: boolean }
    ) => {
      const data = shallowRef<unknown>()
      const error = shallowRef<Error>()
      const status = shallowRef('idle')
      let revision = 0
      const execute = async () => {
        const request = ++revision
        status.value = 'pending'
        try {
          const result = await handler()
          if (request !== revision) return
          data.value = result
          error.value = undefined
          status.value = 'success'
        }
        catch (thrown) {
          if (request !== revision) return
          data.value = undefined
          error.value = thrown as Error
          status.value = 'error'
        }
      }
      const state = {
        data,
        error,
        status,
        pending: computed(() => status.value === 'pending'),
        execute,
        refresh: execute,
        clear() {
          revision++
          data.value = undefined
          error.value = undefined
          status.value = 'idle'
        },
      }
      queryStates.set(key, state)
      if (options.immediate) queueMicrotask(() => { void execute() })
      return state
    }),
  }
})
vi.mock('~/contexts/TravelPlanner/capabilities/Budgeting/usecases/useBudgetOverviewFindUseCase', () => ({
  useBudgetOverviewFindUseCase: () => ({ execute: operations.find }),
}))
vi.mock('~/contexts/TravelPlanner/capabilities/Budgeting/usecases/useBudgetLimitSetUseCase', () => ({
  useBudgetLimitSetUseCase: () => ({ execute: operations.limit }),
}))
vi.mock('~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateCreateUseCase', () => ({
  useCostEstimateCreateUseCase: () => ({ execute: operations.create }),
}))
vi.mock('~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateUpdateUseCase', () => ({
  useCostEstimateUpdateUseCase: () => ({ execute: operations.update }),
}))
vi.mock('~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateRemoveUseCase', () => ({
  useCostEstimateRemoveUseCase: () => ({ execute: operations.remove }),
}))

const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')
const placeId = PlaceId.parse('01a16700-0000-7000-8000-000000000001')
const visitId = TravelPlanVisitId.parse('01a16700-0000-7000-8000-000000000002')
const estimateId = CostEstimateId.parse('01a16700-0000-7000-8000-000000000003')
const secondEstimateId = CostEstimateId.parse('01a16700-0000-7000-8000-000000000005')
const place = { id: placeId, name: '清水寺', locality: '京都市', regionId: RegionId.Kansai }
const notifications: Toast = { success: vi.fn(), error: vi.fn() }
const pages: VueWrapper[] = []
let snapshot: BudgetOverview

beforeEach(() => {
  vi.clearAllMocks()
  queryStates.clear()
  route.params.id = planId
  vi.spyOn(Loggers, 'debug').mockImplementation(() => undefined)
  vi.spyOn(Loggers, 'error').mockImplementation(() => undefined)
  snapshot = {
    plan:             {
      id:          planId,
      title:       TravelPlanTitle.parse('京都の旅'),
      destinationRegionIds: [RegionId.Kansai],
      startDate:   '2026-11-01',
      endDate:     '2026-11-03',
      status:      TravelPlanStatus.Draft,
      highlights:  [],
      visits:      [{ id: visitId, travelPlanId: planId, placeId, place }],
    },
    setting:          { planId },
    estimates:        [],
    estimatedTotal:   Money.create(0),
    historicalPlaces: [place],
  }
  operations.find.mockImplementation(async () => snapshot)
  operations.create.mockImplementation(async input => ({ id: estimateId, ...input }))
  operations.update.mockImplementation(async () => ({ id: estimateId, planId, name: '更新', amount: Money.create(500) }))
  operations.remove.mockResolvedValue(undefined)
  operations.limit.mockImplementation(async (id, limit) => ({ planId: id, limit }))
})

afterEach(() => {
  pages.splice(0).forEach(page => page.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function mountPage(useRealOverlay = false): Promise<VueWrapper> {
  const page = mount(BudgetPage, {
    attachTo: document.body,
    global:   {
      plugins: [{ install(app: App) { Toast.register(app, notifications) } }],
      stubs:   {
        RouterLink:     RouterLinkStub,
        LoadingOverlay: useRealOverlay ? false : { template: '<div><slot /></div>' },
      },
    },
  })
  pages.push(page)
  await flushPromises()
  return page
}

async function enterEstimate(
    page: VueWrapper,
    name = '交通費',
    amount = '1200'
): Promise<void> {
  await page.get('#estimate-name').setValue(name)
  await page.get('#estimate-amount').setValue(amount)
}

function button(page: VueWrapper, text: string) {
  return page.findAll('button').find(button => button.text() === text)!
}

describe('Budget Page', () => {
  it('shows JPY total, limit, remaining and estimate amount without changing input values', async () => {
    snapshot = {
      ...snapshot,
      setting:        { planId, limit: Money.create(10000) },
      estimates:      [{ id: estimateId, planId, name: '交通費', amount: Money.create(1200) }],
      estimatedTotal: Money.create(1200),
      remaining:      Money.create(8800),
      isOverBudget:   false,
    }

    const page = await mountPage()
    const summary = page.get('.budget-page__summary')
    expect(summary.text()).toContain('￥1,200')
    expect(summary.text()).toContain('￥10,000')
    expect(summary.text()).toContain('￥8,800')
    expect(page.get('.budget-page__amount').text()).toBe('￥1,200')
    expect(page.get<HTMLInputElement>('#budget-limit').element.value).toBe('10000')
  })

  it('distinguishes an unset limit from zero and shows the positive over-budget amount', async () => {
    snapshot = { ...snapshot, setting: { planId, limit: Money.create(0) } }
    const zeroLimit = await mountPage()
    expect(zeroLimit.get('.budget-page__summary').text()).toContain('￥0')
    expect(zeroLimit.get('.budget-page__summary').text()).not.toContain('未設定')

    snapshot = {
      ...snapshot,
      setting:        { planId, limit: Money.create(100) },
      estimatedTotal: Money.create(500),
      remaining:      { amount: -400, currency: 'JPY' },
      isOverBudget:   true,
    }
    const overBudget = await mountPage()
    expect(overBudget.get('.budget-page__summary').text()).toContain('上限超過額')
    expect(overBudget.get('.budget-page__summary').text()).toContain('￥400')
    expect(overBudget.get('.budget-page__summary').text()).not.toContain('-￥400')
  })

  it('カード見出しのプラン詳細 Link は同じ ID を使い、再取得中は Overlay で操作を止める', async () => {
    const page = await mountPage(true)
    const heading = page.get('section[aria-labelledby="budget-page-title"] header')
    const link = heading.getComponent(RouterLinkStub)

    expect(page.findAllComponents(RouterLinkStub)).toHaveLength(1)
    expect(link.element.tagName).toBe('A')
    expect(link.props('to')).toEqual({ name: 'travel-plan-detail', params: { id: planId } })
    expect(link.text()).toBe('プラン詳細')
    expect(link.element.closest('[inert]')).toBeNull()

    const refresh = Promise.withResolvers<BudgetOverview>()
    operations.find.mockReturnValueOnce(refresh.promise)
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    expect(link.element.closest('[inert]')).not.toBeNull()

    refresh.resolve(snapshot)
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(link.element.closest('[inert]')).toBeNull()
  })

  it('starts a fresh Budget Query and estimate form for another Plan', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '交通費', amount: Money.create(500) }] }
    const first = await mountPage()
    await button(first, '交通費を編集').trigger('click')
    await first.get('#estimate-name').setValue('最初のプランの未保存値')
    first.unmount()
    pages.splice(pages.indexOf(first), 1)

    const secondId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790')
    route.params.id = secondId
    snapshot = { ...snapshot, plan: { ...snapshot.plan, id: secondId }, setting: { planId: secondId }, estimates: [] }
    const second = await mountPage()
    expect([...queryStates.keys()]).toEqual([`travel-plan:budget:${planId}`, `travel-plan:budget:${secondId}`])
    expect(operations.find).toHaveBeenLastCalledWith(secondId)
    expect(second.find('li form').exists()).toBe(false)
    expect(second.get<HTMLInputElement>('#estimate-name').element.value).toBe('')
    expect(operations.update).not.toHaveBeenCalled()
  })

  it('uses a page-specific Plan key and creates a Plan-wide estimate without a limit', async () => {
    const page = await mountPage()
    expect([...queryStates.keys()]).toEqual([`travel-plan:budget:${planId}`])
    expect(page.text()).toContain('京都の旅')
    expect(page.text()).toContain('未設定')
    expect(page.text()).toContain('見積はまだありません')
    expect((page.get('#estimate-visit').element as HTMLSelectElement).value).toBe('')

    await enterEstimate(page)
    await page.get('.budget-page__estimate-form').trigger('submit')
    await flushPromises()
    expect(operations.create).toHaveBeenCalledWith({ planId, name: '交通費', amount: Money.create(1200), visitId: undefined })
    expect(operations.find).toHaveBeenCalledTimes(2)
    expect(notifications.success).toHaveBeenCalledWith('見積を追加しました。')
    expect((page.get('#estimate-name').element as HTMLInputElement).value).toBe('')
  })

  it('sends Visit identity, prevents same-turn duplicate submit, and preserves input after failure', async () => {
    let rejectCreate!: (error: Error) => void
    operations.create.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectCreate = reject }))
    const page = await mountPage()
    await enterEstimate(page)
    await page.get('#estimate-visit').setValue(visitId)
    const form = page.get('.budget-page__estimate-form')
    const first = form.trigger('submit')
    const second = form.trigger('submit')
    await Promise.all([first, second])
    expect(operations.create).toHaveBeenCalledTimes(1)
    expect(operations.create.mock.calls[0]![0].visitId).toBe(visitId)
    rejectCreate(new Error('internal transport failure'))
    await flushPromises()
    expect((page.get('#estimate-name').element as HTMLInputElement).value).toBe('交通費')
    expect(notifications.error).toHaveBeenCalledTimes(1)
    expect(operations.find).toHaveBeenCalledTimes(1)
  })

  it('keeps dirty estimate and limit input through refresh failure and recovery', async () => {
    const page = await mountPage()
    await enterEstimate(
        page,
        '未保存',
        '300'
    )
    await page.get('#budget-limit').setValue('5000')
    operations.find.mockRejectedValueOnce(new Error('internal server failure'))
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect(page.text()).toContain('入力は保持しています')
    expect((page.get('#estimate-name').element as HTMLInputElement).value).toBe('未保存')
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect((page.get('#estimate-name').element as HTMLInputElement).value).toBe('未保存')
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('5000')
  })

  it('updates untouched limit input after external changes, keeping unset distinct from zero', async () => {
    const page = await mountPage()
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('')

    const changes = [[0, '0'], [1200, '1200'], [0, '0'], [undefined, ''], [2500, '2500'], [undefined, '']] as const
    for (const [amount, expected] of changes) {
      snapshot = { ...snapshot, setting: { planId, limit: amount === undefined ? undefined : Money.create(amount) } }
      await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
      await flushPromises()
      expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe(expected)
    }
    expect(operations.limit).not.toHaveBeenCalled()
    expect(operations.find).toHaveBeenCalledTimes(changes.length + 1)
  })

  it.each(['4500', '-1', '1.5', '9007199254740992', '01000', ' 1000 '])(
      'preserves dirty raw limit input %j through successful refresh, failure and recovery',
      async input => {
        snapshot = { ...snapshot, setting: { planId, limit: Money.create(1000) } }
        const page = await mountPage()
        await page.get('#budget-limit').setValue(input)
        snapshot = { ...snapshot, setting: { planId, limit: Money.create(2000) } }
        await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
        await flushPromises()
        expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe(input)

        operations.find.mockRejectedValueOnce(new Error('temporary failure'))
        await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
        await flushPromises()
        expect(page.text()).toContain('入力は保持しています')
        snapshot = { ...snapshot, setting: { planId, limit: Money.create(3000) } }
        await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
        await flushPromises()
        expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe(input)
        expect(operations.limit).not.toHaveBeenCalled()
      }
  )

  it('updates untouched limit input when a failed refresh recovers', async () => {
    snapshot = { ...snapshot, setting: { planId, limit: Money.create(1000) } }
    const page = await mountPage()
    operations.find.mockRejectedValueOnce(new Error('temporary failure'))
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect(page.text()).toContain('入力は保持しています')

    snapshot = { ...snapshot, setting: { planId, limit: Money.create(2000) } }
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('2000')
  })

  it('follows the next refresh after dirty input is reverted to the last applied value', async () => {
    snapshot = { ...snapshot, setting: { planId, limit: Money.create(1000) } }
    const page = await mountPage()
    await page.get('#budget-limit').setValue('1500')
    snapshot = { ...snapshot, setting: { planId, limit: Money.create(2000) } }
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('1500')

    await page.get('#budget-limit').setValue('1000')
    snapshot = { ...snapshot, setting: { planId, limit: Money.create(3000) } }
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('3000')
  })

  it('adopts the saved canonical limit as the baseline for subsequent refreshes', async () => {
    snapshot = { ...snapshot, setting: { planId, limit: Money.create(1000) } }
    operations.limit.mockImplementationOnce(async (id, limit) => {
      snapshot = { ...snapshot, setting: { planId: id, limit } }
      return snapshot.setting
    })
    const page = await mountPage()
    await page.get('#budget-limit').setValue(' 1500 ')
    await page.get('.budget-page__limit-form').trigger('submit')
    await flushPromises()
    expect(operations.limit).toHaveBeenCalledWith(planId, Money.create(1500))
    expect(operations.find).toHaveBeenCalledTimes(2)
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('1500')

    snapshot = { ...snapshot, setting: { planId, limit: Money.create(2000) } }
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()
    expect((page.get('#budget-limit').element as HTMLInputElement).value).toBe('2000')
  })

  it('edits only the selected row and cancels without writing', async () => {
    snapshot = { ...snapshot, estimates: [
      { id: estimateId, planId, name: '交通費の見積', amount: Money.create(500) },
      { id: secondEstimateId, planId, name: '宿泊費', amount: Money.create(2400), visit: { id: visitId, placeId } },
    ] }
    const page = await mountPage(true)
    const addSection = page.get('section[aria-labelledby="estimate-form-heading"]')
    const rows = page.get('ul[aria-label="登録した見積"]').findAll('li')
    const row = rows[1]!
    await button(page, '交通費の見積を削除').trigger('click')
    expect(page.find('[role="group"][aria-label="交通費の見積の削除確認"]').exists()).toBe(true)

    await button(page, '宿泊費を編集').trigger('click')
    expect(page.find('[role="group"][aria-label="交通費の見積の削除確認"]').exists()).toBe(false)
    expect(addSection.find('form').exists()).toBe(false)
    expect(addSection.text()).toContain('保存するか取り消す')
    expect(rows[0]!.get('h3').text()).toBe('交通費の見積')
    expect(button(page, '交通費の見積を編集').element.disabled).toBe(true)

    const form = row.get<HTMLFormElement>('form')
    const name = row.get<HTMLInputElement>('#estimate-name')
    expect(form.attributes('aria-labelledby')).toBe(row.get('h3').attributes('id'))
    expect(name.element.value).toBe('宿泊費')
    expect(document.activeElement).toBe(name.element)
    for (const id of ['estimate-name', 'estimate-amount', 'estimate-visit']) {
      expect(page.findAll(`#${id}`)).toHaveLength(1)
      expect(form.get<HTMLLabelElement>(`label[for="${id}"]`).element.control).toBe(form.get(`#${id}`).element)
    }
    expect(form.get('#estimate-amount').attributes('aria-describedby')).toBe('estimate-amount-help')
    expect(form.get<HTMLSelectElement>('#estimate-visit').element.value).toBe(visitId)
    await name.setValue('保存しない変更')
    await button(page, '交通費の見積を編集').trigger('click')
    expect(name.element.value).toBe('保存しない変更')

    const cancel = form.get<HTMLButtonElement>('button[type="button"]')
    expect(cancel.text()).toBe('取り消す')
    cancel.element.focus()
    await cancel.trigger('click')
    await flushPromises()
    expect(row.find('form').exists()).toBe(false)
    expect(row.get('h3').text()).toBe('宿泊費')
    expect(document.activeElement).toBe(button(page, '宿泊費を編集').element)
    expect(addSection.get<HTMLInputElement>('#estimate-name').element.value).toBe('')
    expect(operations.create).not.toHaveBeenCalled()
    expect(operations.update).not.toHaveBeenCalled()
    expect(operations.remove).not.toHaveBeenCalled()
  })

  it('keeps the row editor and native submit guard when the update fails', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '交通費', amount: Money.create(500) }] }
    const update = Promise.withResolvers<CostEstimate>()
    operations.update.mockReturnValueOnce(update.promise)
    const page = await mountPage(true)
    await button(page, '交通費を編集').trigger('click')
    await enterEstimate(page, '変更した交通費', '650')
    await page.get('#estimate-visit').setValue(visitId)

    const form = page.get<HTMLFormElement>('li form')
    const submit = form.get<HTMLButtonElement>('button[type="submit"]')
    const nativeSubmit = vi.fn()
    form.element.addEventListener('submit', nativeSubmit)
    expect(submit.element.form).toBe(form.element)
    submit.element.focus()
    submit.element.click()
    // DOM の disabled 更新前でも、同じ Form から二度目の更新を開始しない。
    form.element.requestSubmit(submit.element)
    await flushPromises()

    expect(nativeSubmit).toHaveBeenCalledTimes(2)
    expect(operations.update).toHaveBeenCalledExactlyOnceWith(estimateId, {
      name: '変更した交通費', amount: Money.create(650), visitId,
    })
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    expect(form.element.closest('[inert]')).not.toBeNull()
    expect(submit.element.disabled).toBe(true)

    update.reject(new Error('update failure'))
    await flushPromises()
    expect(page.get<HTMLDialogElement>('dialog').element.open).toBe(false)
    expect(page.get('li form').element).toBe(form.element)
    expect(form.get<HTMLInputElement>('#estimate-name').element.value).toBe('変更した交通費')
    expect(form.get<HTMLInputElement>('#estimate-amount').element.value).toBe('650')
    expect(form.get<HTMLSelectElement>('#estimate-visit').element.value).toBe(visitId)
    expect(submit.element.disabled).toBe(false)
    expect(notifications.error).toHaveBeenCalledOnce()
    expect(notifications.success).not.toHaveBeenCalled()
    expect(operations.find).toHaveBeenCalledOnce()
  })

  it.each(['own dialog', 'other control'] as const)('waits for the mandatory refresh and native close before handling focus on %s', async (focusOwner) => {
    const estimate = { id: estimateId, planId, name: '交通費', amount: Money.create(500) }
    snapshot = { ...snapshot, estimates: [estimate] }
    const page = await mountPage(true)
    const update = Promise.withResolvers<CostEstimate>()
    const refresh = Promise.withResolvers<BudgetOverview>()
    operations.update.mockReturnValueOnce(update.promise)
    operations.find.mockReturnValueOnce(refresh.promise)
    await button(page, '交通費を編集').trigger('click')
    await enterEstimate(page, '更新済み', '650')
    const dialog = page.get<HTMLDialogElement>('dialog').element
    vi.spyOn(dialog, 'close').mockImplementation(() => { dialog.open = false })
    const save = button(page, '変更を保存')
    save.element.focus()
    save.element.click()
    await flushPromises()
    expect(dialog.open).toBe(true)
    dialog.focus()

    const updated = { ...estimate, name: '更新済み', amount: Money.create(650) }
    update.resolve(updated)
    await flushPromises()
    expect(operations.find).toHaveBeenCalledTimes(2)
    expect(dialog.open).toBe(true)
    expect(button(page, '交通費を編集').element.disabled).toBe(true)

    refresh.resolve({ ...snapshot, estimates: [updated] })
    await flushPromises()
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(dialog)
    const restored = button(page, '更新済みを編集').element

    dialog.dispatchEvent(new Event('close'))
    const outside = page.get<HTMLButtonElement>('button[aria-label="見積・予算を更新"]').element
    if (focusOwner === 'other control') {
      outside.focus()
    }
    await flushPromises()
    expect(document.activeElement).toBe(focusOwner === 'own dialog' ? restored : outside)
    expect(page.get('li h3').text()).toBe('更新済み')
    expect(notifications.success).toHaveBeenCalledExactlyOnceWith('見積を更新しました。')
  })

  it.each(['row missing', 'query failure'] as const)('uses the recovery focus if the mandatory refresh finishes with %s', async (result) => {
    const estimate = { id: estimateId, planId, name: '交通費', amount: Money.create(500) }
    snapshot = { ...snapshot, estimates: [estimate] }
    const page = await mountPage(true)
    await button(page, '交通費を編集').trigger('click')
    if (result === 'row missing') {
      operations.find.mockResolvedValueOnce({ ...snapshot, estimates: [] })
    }
    else {
      operations.find.mockRejectedValueOnce(new Error('refresh failure'))
    }
    const save = button(page, '変更を保存')
    save.element.focus()
    save.element.click()
    await flushPromises()

    const target = result === 'row missing'
        ? page.get('#estimate-list-heading')
        : page.get('[role="alert"]')
    expect(document.activeElement).toBe(target.element)
    expect(page.find('li form').exists()).toBe(false)
    expect(operations.update).toHaveBeenCalledOnce()
    expect(operations.find).toHaveBeenCalledTimes(2)
  })

  it.each(['row missing', 'query failure'] as const)('retains editing values and a usable cancel when a manual refresh yields %s', async (result) => {
    const estimate = { id: estimateId, planId, name: '交通費', amount: Money.create(500) }
    snapshot = { ...snapshot, estimates: [estimate] }
    const page = await mountPage(true)
    await button(page, '交通費を編集').trigger('click')
    await enterEstimate(page, '未保存の交通費', '650')
    await page.get('#estimate-visit').setValue(visitId)

    if (result === 'row missing') {
      operations.find.mockResolvedValueOnce({ ...snapshot, estimates: [] })
    }
    else {
      operations.find.mockRejectedValueOnce(new Error('refresh failure'))
    }
    await page.get('button[aria-label="見積・予算を更新"]').trigger('click')
    await flushPromises()

    const recovery = page.get('section[aria-labelledby="estimate-list-heading"] form')
    expect(page.find('li form').exists()).toBe(false)
    expect(page.findAll('form.budget-page__estimate-form')).toHaveLength(1)
    expect(recovery.get<HTMLInputElement>('#estimate-name').element.value).toBe('未保存の交通費')
    expect(recovery.get<HTMLInputElement>('#estimate-amount').element.value).toBe('650')
    expect(recovery.get<HTMLSelectElement>('#estimate-visit').element.value).toBe(visitId)
    expect(recovery.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(true)
    expect(page.text().includes('編集中の見積は最新の一覧にありません。')).toBe(result === 'row missing')
    await recovery.trigger('submit')
    expect(operations.update).not.toHaveBeenCalled()

    const cancel = recovery.get<HTMLButtonElement>('button[type="button"]')
    expect(cancel.element.disabled).toBe(false)
    cancel.element.focus()
    await cancel.trigger('click')
    await flushPromises()

    const target = result === 'row missing'
        ? page.get('#estimate-list-heading')
        : page.get('[role="alert"]')
    expect(document.activeElement).toBe(target.element)
    expect(page.get<HTMLInputElement>('#estimate-name').element.value).toBe('')
    expect(operations.create).not.toHaveBeenCalled()
    expect(operations.update).not.toHaveBeenCalled()
  })

  it('retains a removed Visit association while editing amount, then permits explicit unlink', async () => {
    const oldVisit = TravelPlanVisitId.parse('01a16700-0000-7000-8000-000000000004')
    snapshot = {
      ...snapshot,
      estimates: [{ id: estimateId, planId, name: '拝観料', amount: Money.create(500), visit: { id: oldVisit, placeId } }],
    }
    const page = await mountPage()
    expect(page.text()).toContain('清水寺（関連する訪問予定は削除済み）')
    await button(page, '拝観料を編集').trigger('click')
    await page.get('#estimate-amount').setValue('600')
    await page.get('.budget-page__estimate-form').trigger('submit')
    await flushPromises()
    const firstChanges = operations.update.mock.calls[0]![1]
    expect(operations.update.mock.calls[0]![0]).toBe(estimateId)
    expect(firstChanges.amount).toEqual(Money.create(600))
    expect(Object.hasOwn(firstChanges, 'visitId')).toBe(false)

    await button(page, '拝観料を編集').trigger('click')
    await page.get('#estimate-visit').setValue('')
    await page.get('.budget-page__estimate-form').trigger('submit')
    await flushPromises()
    const secondChanges = operations.update.mock.calls[1]![1]
    expect(Object.hasOwn(secondChanges, 'visitId')).toBe(true)
    expect(secondChanges.visitId).toBeUndefined()
    expect(operations.find).toHaveBeenCalledTimes(3)
  })

  it('does not infer Place deletion from unavailable historical Place data', async () => {
    snapshot = {
      ...snapshot,
      historicalPlaces: [],
      estimates:        [{ id: estimateId,
        planId,
        name:   '歴史的見積',
        amount: Money.create(100),
        visit:  {
          id: TravelPlanVisitId.parse('01a16700-0000-7000-8000-000000000004'),
          placeId,
        } }],
    }
    const page = await mountPage()
    expect(page.text()).toContain('場所の情報を取得できません')
    expect(page.text()).not.toContain('場所は削除済み')
  })

  it('sets and clears the limit without replacing dirty estimate input and refreshes every completion', async () => {
    const page = await mountPage()
    await enterEstimate(
        page,
        '保存前の宿泊費',
        '30000'
    )
    await page.get('#budget-limit').setValue('0')
    await page.get('.budget-page__limit-form').trigger('submit')
    await flushPromises()
    expect(operations.limit).toHaveBeenLastCalledWith(planId, Money.create(0))
    expect((page.get('#estimate-name').element as HTMLInputElement).value).toBe('保存前の宿泊費')
    await page.get('#budget-limit').setValue('')
    await page.get('.budget-page__limit-form').trigger('submit')
    await flushPromises()
    expect(operations.limit).toHaveBeenLastCalledWith(planId, undefined)
    expect(operations.find).toHaveBeenCalledTimes(3)
  })

  it('displays over-budget state and requires an explicit row confirmation before removing', async () => {
    snapshot = {
      ...snapshot,
      setting:        { planId, limit: Money.create(100) },
      estimates:      [{ id: estimateId, planId, name: '宿泊費', amount: Money.create(500) }],
      estimatedTotal: Money.create(500),
      remaining:      { amount: -400, currency: 'JPY' },
      isOverBudget:   true,
    }
    const page = await mountPage()
    expect(page.text()).toContain('上限超過額')
    expect(page.text()).toContain('見積は引き続き登録できます')
    await button(page, '宿泊費を削除').trigger('click')
    expect(operations.remove).not.toHaveBeenCalled()
    await button(page, '削除する').trigger('click')
    await flushPromises()
    expect(operations.remove).toHaveBeenCalledWith(estimateId)
    expect(operations.find).toHaveBeenCalledTimes(2)
  })

  it('does not dispatch invalid or unsafe money and does not silently replace another Form', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '登録済', amount: Money.create(0) }] }
    const page = await mountPage()
    await enterEstimate(
        page,
        '未保存',
        '9007199254740992'
    )
    await page.get('.budget-page__estimate-form').trigger('submit')
    expect(operations.create).not.toHaveBeenCalled()
    expect(button(page, '登録済を編集').attributes('disabled')).toBeDefined()
    expect((page.get('#estimate-name').element as HTMLInputElement).value).toBe('未保存')
    expect(CostEstimateForm.isValid({ name: 'x', amount: '-1', visitId: '' })).toBe(false)
    expect(CostEstimateForm.isValid({ name: 'x', amount: '1.5', visitId: '' })).toBe(false)
  })

  it('returns focus to the row trigger when removal confirmation is cancelled', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '宿泊費', amount: Money.create(500) }] }
    const page = await mountPage(true)
    const trigger = button(page, '宿泊費を削除')
    trigger.element.focus()
    await trigger.trigger('click')
    const cancel = button(page, '取り消す')
    cancel.element.focus()
    await cancel.trigger('click')
    await flushPromises()
    expect(page.find('.budget-page__remove-confirm').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger.element)
    expect(operations.remove).not.toHaveBeenCalled()
  })

  it('focuses the list only after removal, mandatory refresh and the modal have completed', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '宿泊費', amount: Money.create(500) }] }
    let completeRemoval!: () => void
    let completeRefresh!: (data: BudgetOverview) => void
    operations.remove.mockImplementationOnce(() => new Promise<void>(resolve => { completeRemoval = resolve }))
    const page = await mountPage(true)
    operations.find.mockImplementationOnce(() => new Promise<BudgetOverview>(resolve => { completeRefresh = resolve }))
    await button(page, '宿泊費を削除').trigger('click')
    const confirm = button(page, '削除する')
    confirm.element.focus()
    await confirm.trigger('click')
    expect((page.get('dialog').element as HTMLDialogElement).open).toBe(true)

    completeRemoval()
    await flushPromises()
    expect(operations.find).toHaveBeenCalledTimes(2)
    expect((page.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(document.activeElement).not.toBe(page.get('#estimate-list-heading').element)

    completeRefresh({ ...snapshot, estimates: [] })
    await flushPromises()
    expect((page.get('dialog').element as HTMLDialogElement).open).toBe(false)
    expect(page.get('.loading-overlay__content').attributes('inert')).toBeUndefined()
    expect(document.activeElement).toBe(page.get('#estimate-list-heading').element)
    expect(page.text()).toContain('見積はまだありません')
  })

  it('keeps the confirmation and restores its action focus when removal fails', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '宿泊費', amount: Money.create(500) }] }
    let failRemoval!: (error: Error) => void
    operations.remove.mockImplementationOnce(() => new Promise((_resolve, reject) => { failRemoval = reject }))
    const page = await mountPage(true)
    await button(page, '宿泊費を削除').trigger('click')
    const confirm = button(page, '削除する')
    confirm.element.focus()
    await confirm.trigger('click')
    failRemoval(new Error('failed to remove'))
    await flushPromises()
    expect(page.find('.budget-page__remove-confirm').exists()).toBe(true)
    expect((page.get('dialog').element as HTMLDialogElement).open).toBe(false)
    expect(document.activeElement).toBe(confirm.element)
    expect(operations.find).toHaveBeenCalledTimes(1)
    expect(notifications.error).toHaveBeenCalledTimes(1)
  })

  it('focuses the recovery message if the post-removal refresh fails', async () => {
    snapshot = { ...snapshot, estimates: [{ id: estimateId, planId, name: '宿泊費', amount: Money.create(500) }] }
    const page = await mountPage(true)
    operations.find.mockRejectedValueOnce(new Error('failed to refresh'))
    await button(page, '宿泊費を削除').trigger('click')
    const confirm = button(page, '削除する')
    confirm.element.focus()
    await confirm.trigger('click')
    await flushPromises()
    expect(page.find('#estimate-list-heading').exists()).toBe(false)
    expect((page.get('dialog').element as HTMLDialogElement).open).toBe(false)
    expect(document.activeElement).toBe(page.get('[role="alert"]').element)
    expect(notifications.success).toHaveBeenCalledWith('見積を削除しました。')
    expect(notifications.error).toHaveBeenCalledTimes(1)
  })
})
