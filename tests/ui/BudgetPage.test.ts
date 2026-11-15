// @vitest-environment happy-dom
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import type { App } from 'vue'

import type { BudgetOverview } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/outputs/BudgetOverview'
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
const place = { id: placeId, name: '清水寺', locality: '京都市' }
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
          destination: '京都',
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

  it('separates the Query lifecycle of different Plans', async () => {
    await mountPage()
    const secondId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651790')
    route.params.id = secondId
    await mountPage()
    expect([...queryStates.keys()]).toEqual([`travel-plan:budget:${planId}`, `travel-plan:budget:${secondId}`])
    expect(operations.find).toHaveBeenLastCalledWith(secondId)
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
