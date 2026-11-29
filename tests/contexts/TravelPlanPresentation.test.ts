import { describe, expect, it } from 'vitest'

import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlanContentForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm'
import { TravelPlanRenameForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'

const travelPlan = TravelPlan.create({
  destinationRegionIds: [RegionId.Shikoku],
  endDate:     '2026-10-14',
  highlights:  ['美術館'],
  visits:      [],
  id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
  startDate:   '2026-10-11',
  title:       TravelPlanTitle.parse('秋の旅'),
})

describe('TravelPlanContentForm の content validity', () => {
  it('Create / Edit が共通型を使っても Form / Input / Domain の配列を共有しない', () => {
    const createForm = TravelPlanContentForm.new()
    const editForm = TravelPlanContentForm.fromPlan(travelPlan)
    const input = TravelPlanContentForm.toInput(editForm)
    editForm.destinationRegionIds.push(RegionId.Chugoku)
    expect(input.destinationRegionIds).toEqual([RegionId.Shikoku])
    expect(travelPlan.destinationRegionIds).toEqual([RegionId.Shikoku])
    editForm.highlights.push('未保存のハイライト')
    expect(createForm.highlights).toEqual([])
    expect(input.highlights).toEqual(['美術館'])
    expect(travelPlan.highlights).toEqual(['美術館'])
    expect(Object.hasOwn(TravelPlanContentForm.toInput(createForm), 'description')).toBe(true)
  })
  it.each([
    { title: '', valid: false },
    { title: ' \t\n ', valid: false },
    { title: '  旅  ', valid: true },
    { title: '旅'.repeat(80), valid: true },
    { title: `  ${'旅'.repeat(80)}  `, valid: true },
    { title: '旅'.repeat(81), valid: false },
  ])('title %j の trim 後の長さを判定し、入力は保持する', ({ title, valid }) => {
    const form = Object.freeze({ ...TravelPlanContentForm.fromPlan(travelPlan), title })
    expect(TravelPlanContentForm.isValid(form)).toBe(valid)
    expect(form.title).toBe(title)
  })

  it.each([
    { ids: [], valid: false },
    { ids: [RegionId.Kansai], valid: true },
    { ids: [RegionId.Chugoku, RegionId.Kansai], valid: true },
    { ids: [RegionId.Kansai, RegionId.Kansai], valid: false },
    { ids: ['01a16700-0000-7000-8000-000000000001' as RegionId], valid: false },
  ])('行き先 IDs %j から既知の重複しない選択だけを受け付ける', ({ ids, valid }) => {
    const form = { ...TravelPlanContentForm.fromPlan(travelPlan), destinationRegionIds: ids }
    expect(TravelPlanContentForm.isValid(form)).toBe(valid)
    expect(TravelPlanContentForm.toInput(form).destinationRegionIds).toEqual(ids)
    expect(TravelPlanContentForm.toInput(form).destinationRegionIds).not.toBe(ids)
  })

  it('選択した地域順で Create 名を生成し、入出力配列を共有しない', () => {
    const selected = [RegionId.Kansai, RegionId.Chugoku, RegionId.Shikoku]
    const form = TravelPlanContentForm.new(selected)
    const updateInput = TravelPlanContentForm.toUpdateInput(form)
    expect(form.title).toBe('関西・中国・四国への旅')
    form.destinationRegionIds.shift()
    expect(selected).toHaveLength(3)
    expect(updateInput.destinationRegionIds).toEqual(selected)
    expect(TravelPlanContentForm.initialTitle(RegionId.all).length).toBeLessThanOrEqual(80)
  })

  it.each([
    '2026-2-03',
    '2026-02-30',
  ])('形式・実在性が不正な日付 %j を開始側・終了側とも拒否する', (date) => {
    const form = TravelPlanContentForm.fromPlan(travelPlan)
    expect(TravelPlanContentForm.isValid({ ...form, startDate: date })).toBe(false)
    expect(TravelPlanContentForm.isValid({ ...form, endDate: date })).toBe(false)
  })

  it('未定の帰着日を空の入力欄にし、出発日があれば値なしの帰着日を保存できる', () => {
    const form = TravelPlanContentForm.fromPlan({ ...travelPlan, endDate: undefined })
    expect(form.endDate).toBe('')
    expect(TravelPlanContentForm.isValid(form)).toBe(true)
    expect(TravelPlanContentForm.isValid({ ...form, startDate: '' })).toBe(false)
    expect(TravelPlanContentForm.toInput(form)).toHaveProperty('endDate', undefined)
    expect(TravelPlanContentForm.toUpdateInput(form)).toHaveProperty('endDate', undefined)
  })

  it('実在する日付の同日指定を許可する', () => {
    const form = {
      ...TravelPlanContentForm.fromPlan(travelPlan),
      startDate: '2026-10-11',
      endDate:   '2026-10-11',
    }
    expect(TravelPlanContentForm.isValid(form)).toBe(true)
  })

  it('開始日 <= 終了日を保存条件とし、判定で逆転した日付を交換しない', () => {
    const form = Object.freeze({
      ...TravelPlanContentForm.fromPlan(travelPlan),
      startDate: '2026-10-14',
      endDate:   '2026-10-11',
    })
    expect(TravelPlanContentForm.isValid(form)).toBe(false)
    expect(form.startDate).toBe('2026-10-14')
    expect(form.endDate).toBe('2026-10-11')
    expect(TravelPlanContentForm.toInput(form)).toMatchObject({
      startDate: '2026-10-14',
      endDate:   '2026-10-11',
    })
  })

  it.each([
    { highlights: [], valid: true },
    { highlights: ['美術館'], valid: true },
    { highlights: [' '], valid: true },
    { highlights: ['美術館', ''], valid: false },
  ])('highlights %j は空配列を許可し、空要素だけを拒否する', ({ highlights, valid }) => {
    const form = { ...TravelPlanContentForm.fromPlan(travelPlan), highlights }
    Object.freeze(highlights)
    expect(TravelPlanContentForm.isValid(form)).toBe(valid)
    expect(form.highlights).toBe(highlights)
  })

  it.each(['', ' \t\n ', '補足説明'])('description %j と既存の値なし変換を維持する', (description) => {
    const form = { ...TravelPlanContentForm.fromPlan(travelPlan), description }
    expect(TravelPlanContentForm.isValid(form)).toBe(true)
    const input = TravelPlanContentForm.toInput(form)
    expect(Object.hasOwn(input, 'description')).toBe(true)
    expect(input.description).toBe(description === '' ? undefined : description)
    expect(form.description).toBe(description)
  })
})

describe('TravelPlanContentForm の明示的な日付調整', () => {
  it('他項目が invalid でも有効な逆順日付を交換し、元 Form と他 field を変更しない', () => {
    const form = {
      ...TravelPlanContentForm.fromPlan(travelPlan),
      startDate:   '2026-10-14',
      endDate:     '2026-10-11',
      title:       '',
      destinationRegionIds: [],
      description: '  補足  ',
      highlights:  [''],
    }
    Object.freeze(form.highlights)
    Object.freeze(form)
    const original = structuredClone(form)
    const ordered = TravelPlanContentForm.orderDates(form)

    expect(ordered).not.toBe(form)
    expect(ordered).toEqual({ ...original, startDate: '2026-10-11', endDate: '2026-10-14' })
    expect(ordered.highlights).toBe(form.highlights)
    expect(form).toEqual(original)
    expect(TravelPlanContentForm.isValid(ordered)).toBe(false)
  })

  it.each([
    { startDate: '', endDate: '2026-10-11' },
    { startDate: '2026-10-14', endDate: '' },
    { startDate: '2026-02-30', endDate: '2026-02-01' },
    { startDate: '2026-03-01', endDate: '2026-02-30' },
    { startDate: '2026-10-11', endDate: '2026-10-11' },
    { startDate: '2026-10-11', endDate: '2026-10-14' },
  ])('空欄・不正・同日・昇順 %j では元の値・参照を返す', (dates) => {
    const form = Object.freeze({ ...TravelPlanContentForm.fromPlan(travelPlan), ...dates })
    expect(TravelPlanContentForm.orderDates(form)).toBe(form)
  })

  it('取得時の逆転した日付は fromPlan で保持する', () => {
    const plan = TravelPlan.create({ ...travelPlan, startDate: '2026-10-14', endDate: '2026-10-11' })
    const form = TravelPlanContentForm.fromPlan(plan)
    expect(form.startDate).toBe(plan.startDate)
    expect(form.endDate).toBe(plan.endDate)
    expect(TravelPlanContentForm.isValid(form)).toBe(false)
  })
})

describe('TravelPlan presentation models', () => {
  it.each(['瀬戸内の旅', '', '  瀬戸内の旅  '])('copy は raw title %j を保持し、元 Form を変更しない', (title) => {
    const initial = Object.freeze(TravelPlanRenameForm.fromPlan(travelPlan))
    const edited = TravelPlanRenameForm.copy(initial, title)

    expect(initial).toEqual({ title: '秋の旅' })
    expect(edited).toEqual({ title })
    expect(edited).not.toBe(initial)
  })
})
