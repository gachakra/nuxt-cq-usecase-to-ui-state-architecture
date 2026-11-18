import { describe, expect, it, vi } from 'vitest'
import { v7 } from 'uuid'
import { Money } from '~/contexts/TravelPlanner/shared/domain/Money'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { CurrencyCode } from '~/contexts/TravelPlanner/shared/domain/CurrencyCode'
import { CostEstimate } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/entities/CostEstimate'
import { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { TravelPlanStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanVisitStore } from '../../server/contexts/TravelPlanner/persistence/TravelPlanVisitStore'
import { PlaceStore } from '../../server/contexts/TravelPlanner/persistence/PlaceStore'
import { CostEstimateStore, CostEstimateStoreError } from '../../server/contexts/TravelPlanner/persistence/CostEstimateStore'
import { BudgetSettingStore } from '../../server/contexts/TravelPlanner/persistence/BudgetSettingStore'
import { BudgetOverviewProjection } from '../../server/contexts/TravelPlanner/persistence/BudgetOverviewProjection'
import { CostEstimateCreateRequestSchema, CostEstimateUpdateRequestSchema } from '../../server/contexts/TravelPlanner/http/schemas/CostEstimateSchemas'

const placeId = PlaceStore.list()[0]!.id
const money = (value: number) => ({ value, currency: 'JPY' as const })
const createPlan = () => TravelPlanStore.create({
    plan_title:         'Budget test',
    destination_region_ids: ['kansai' as const],
    start_date:         '2027-01-01',
    end_date:           '2027-01-03',
    highlights:         [],
    place_ids_to_visit: [placeId],
})

describe('Money / CostEstimate の canonical Domain meaning', () => {
  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('不正金額 %s を拒否する', value => {
    expect(() => Money.create(value)).toThrow(DomainInvariantError)
  })
  it('JPYゼロ・safe上限と合計を扱い、異通貨・overflowを拒否する', () => {
    expect(Money.sum([])).toEqual({ amount: 0, currency: 'JPY' })
    expect(Money.sum([Money.create(12), Money.create(34)])).toEqual(Money.create(46))
    expect(Money.create(Number.MAX_SAFE_INTEGER)).toEqual({ amount: Number.MAX_SAFE_INTEGER, currency: 'JPY' })
    expect(() => Money.create(1, 'USD' as CurrencyCode)).toThrow(DomainInvariantError)
    expect(() => Money.sum([Money.create(Number.MAX_SAFE_INTEGER), Money.create(1)])).toThrow(DomainInvariantError)
  })
  it('ID / name / money を検証し association snapshot をdefensive copyする', () => {
    const input = {
        id:     CostEstimateId.parse(v7()),
        planId: TravelPlanId.parse(v7()),
        name:   '  交通費  ',
        amount: Money.create(1500),
        visit:  { id: TravelPlanVisitId.parse(v7()), placeId: PlaceId.parse(placeId) },
    }
    const estimate = CostEstimate.create(input)
    expect(estimate.name).toBe('交通費')
    expect(estimate.amount).not.toBe(input.amount)
    expect(estimate.visit).not.toBe(input.visit)
    expect(() => CostEstimate.create({ ...input, name: ' ' })).toThrow(DomainInvariantError)
    expect(() => CostEstimate.create({ ...input, name: 'a'.repeat(121) })).toThrow(DomainInvariantError)
    expect(CostEstimateId.isValid(input.id.toUpperCase())).toBe(false)
  })
})

describe('CostEstimate persistence / Budgeting snapshot', () => {
  it('上限なしでもPlan全体とVisit見積を保存・合算し、上限は設定変更解除できる', () => {
    const plan = createPlan()
    const whole = CostEstimateStore.create(plan.id, { name: '航空券', amount: money(12000) })
    const visit = CostEstimateStore.create(plan.id, { name: '入場料', amount: money(2000), visit_id: plan.visits[0]!.id })
    expect(whole.visit).toBeNull()
    expect(visit.visit).toEqual({ id: plan.visits[0]!.id, place_id: placeId })
    const initial = BudgetOverviewProjection.find(plan.id)
    expect(initial.estimated_total).toEqual(money(14000))
    expect(initial.remaining).toBeNull()
    expect(initial.is_over_budget).toBeNull()
    BudgetSettingStore.setLimit(plan.id, money(10000))
    const over = BudgetOverviewProjection.find(plan.id)
    expect(over.remaining).toEqual(money(-4000))
    expect(over.is_over_budget).toBe(true)
    // 超過状態でも見積保存を禁止しない。
    CostEstimateStore.update(whole.id, { amount: money(13000) })
    BudgetSettingStore.setLimit(plan.id, money(20000))
    expect(BudgetOverviewProjection.find(plan.id).remaining).toEqual(money(5000))
    BudgetSettingStore.setLimit(plan.id, null)
    expect(BudgetOverviewProjection.find(plan.id).remaining).toBeNull()
  })
  it('Visit削除後も見積と金額・Place snapshotを保持し、同じPlaceの再追加へ自動再関連付けしない', () => {
    const plan = createPlan()
    const oldVisit = plan.visits[0]!
    const estimate = CostEstimateStore.create(plan.id, { name: '入場料', amount: money(2500), visit_id: oldVisit.id })
    TravelPlanVisitStore.remove(plan.id, oldVisit.id)
    TravelPlanVisitStore.add(plan.id, placeId)
    const current = TravelPlanStore.findById(plan.id)!
    expect(current.visits[0]!.id).not.toBe(oldVisit.id)
    const overview = BudgetOverviewProjection.find(plan.id)
    expect(overview.estimates[0]!.visit).toEqual({ id: oldVisit.id, place_id: placeId })
    expect(overview.estimated_total).toEqual(money(2500))
    expect(overview.historical_places).toContainEqual(PlaceStore.findById(placeId))
    // 名称変更は過去関連を維持。明示的な再指定は現在有効なVisitに限定する。
    expect(CostEstimateStore.update(estimate.id, { name: '過去の入場料' }).visit?.id).toBe(oldVisit.id)
    expect(() => CostEstimateStore.update(estimate.id, { visit_id: oldVisit.id })).toThrow(CostEstimateStoreError)
    expect(CostEstimateStore.update(estimate.id, { visit_id: null }).visit).toBeNull()
    expect(CostEstimateStore.update(estimate.id, { visit_id: current.visits[0]!.id }).visit?.id).toBe(current.visits[0]!.id)
  })
  it('全体PUTでVisitを削除しても見積は残る', () => {
    const plan = createPlan()
    const estimate = CostEstimateStore.create(plan.id, { name: '予約', amount: money(500), visit_id: plan.visits[0]!.id })
    TravelPlanStore.replacePlan(plan.id, {
        plan_title:  plan.title,
        destination_region_ids: plan.destination_region_ids,
        start_date:  plan.start_date,
        end_date:    plan.end_date,
        description: null,
        highlights:  [],
        visits:      [],
    })
    expect(BudgetOverviewProjection.find(plan.id).estimates).toEqual([estimate])
  })
  it('別Plan・不存在・削除済みVisit関連を保存前に拒否しpartial mutationしない', () => {
    const plan = createPlan()
    const other = createPlan()
    const before = CostEstimateStore.list(plan.id)
    expect(() => CostEstimateStore.create(plan.id, { name: 'invalid', amount: money(1), visit_id: other.visits[0]!.id })).toThrow(CostEstimateStoreError)
    expect(() => CostEstimateStore.create(plan.id, { name: 'invalid', amount: money(1), visit_id: v7() })).toThrow(CostEstimateStoreError)
    expect(CostEstimateStore.list(plan.id)).toEqual(before)
    expect(() => CostEstimateStore.create(v7(), { name: 'missing', amount: money(1) })).toThrow(CostEstimateStoreError)
  })
  it('合計overflowを確定前に拒否し、失敗した更新も現在値を保持する', () => {
    const plan = createPlan()
    const first = CostEstimateStore.create(plan.id, { name: '最大', amount: money(Number.MAX_SAFE_INTEGER - 1) })
    const second = CostEstimateStore.create(plan.id, { name: '残り', amount: money(1) })
    expect(() => CostEstimateStore.create(plan.id, { name: '超過', amount: money(1) })).toThrow(CostEstimateStoreError)
    expect(() => CostEstimateStore.update(second.id, { amount: money(2) })).toThrow(CostEstimateStoreError)
    expect(CostEstimateStore.list(plan.id)).toEqual([first, second])
    expect(BudgetOverviewProjection.find(plan.id).estimated_total.value).toBe(Number.MAX_SAFE_INTEGER)
  })
  it('返却値・一覧・Overviewの変更は保存値を変更しない', () => {
    const plan = createPlan()
    const estimate = CostEstimateStore.create(plan.id, { name: 'copy', amount: money(7) })
    estimate.amount.value = 100
    const overview = BudgetOverviewProjection.find(plan.id)
    overview.estimates[0]!.amount.value = 101
    expect(CostEstimateStore.list(plan.id)[0]!.amount.value).toBe(7)
    CostEstimateStore.remove(estimate.id)
    expect(CostEstimateStore.list(plan.id)).toEqual([])
    expect(() => CostEstimateStore.remove(estimate.id)).toThrow(CostEstimateStoreError)
  })
  it('過去Place取得不能を欠落lookupとして返し、active VisitのPlace欠落は内部整合性failureとする', () => {
    const plan = createPlan()
    CostEstimateStore.create(plan.id, { name: 'history', amount: money(1), visit_id: plan.visits[0]!.id })
    TravelPlanVisitStore.remove(plan.id, plan.visits[0]!.id)
    const lookup = vi.spyOn(PlaceStore, 'findById').mockReturnValue(undefined)
    expect(BudgetOverviewProjection.find(plan.id).historical_places).toEqual([])
    lookup.mockRestore()
    const activePlan = createPlan()
    const activeLookup = vi.spyOn(PlaceStore, 'findById').mockReturnValue(undefined)
    expect(() => BudgetOverviewProjection.find(activePlan.id)).toThrow(CostEstimateStoreError)
    activeLookup.mockRestore()
  })
  it('HTTP request schemaは不正金額・余分field・空PATCHを拒否する', () => {
    expect(CostEstimateCreateRequestSchema.safeParse({ name: 'a', amount: money(-1) }).success).toBe(false)
    expect(CostEstimateUpdateRequestSchema.safeParse({}).success).toBe(false)
    expect(CostEstimateUpdateRequestSchema.safeParse({ plan_id: v7() }).success).toBe(false)
    expect(CostEstimateUpdateRequestSchema.parse({ visit_id: null })).toEqual({ visit_id: null })
  })
})
