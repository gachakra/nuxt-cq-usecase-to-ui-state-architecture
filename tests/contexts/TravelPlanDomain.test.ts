import { describe, expect, it } from 'vitest'

import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanChanges } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanChanges'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'

const values: TravelPlan = {
  id: TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
  status: TravelPlanStatus.Draft,
  title: TravelPlanTitle.parse('秋の旅'),
  destination: '直島',
  startDate: '2026-10-11',
  endDate: '2026-10-14',
  highlights: ['美術館'],
}

describe('TravelPlan の canonical value operations', () => {
  it.each([{}, { description: undefined }, { description: '補足' }])('create は %j の presence を保ち、配列を共有しない', (description) => {
    const source = Object.freeze({ ...values, ...description, highlights: Object.freeze(['美術館']) })
    const created = TravelPlan.create(source)
    expect(created).toEqual(source)
    expect(created).not.toBe(source)
    expect(created.highlights).not.toBe(source.highlights)
    expect(Object.hasOwn(created, 'description')).toBe(Object.hasOwn(source, 'description'))
  })

  it('merge は description の維持・明示消去、空配列置換、status 変更を非破壊に行う', () => {
    const source = Object.freeze(TravelPlan.create({ ...values, description: '保持する説明' }))
    Object.freeze(source.highlights)
    const highlights: string[] = []
    const changes = Object.freeze({ description: undefined, highlights, status: TravelPlanStatus.Ready })
    const merged = TravelPlan.merge(source, changes)
    expect(TravelPlan.merge(source, {}).description).toBe('保持する説明')
    expect(Object.hasOwn(merged, 'description')).toBe(true)
    expect(merged.description).toBeUndefined()
    expect(merged.highlights).toEqual([])
    expect(merged.highlights).not.toBe(highlights)
    expect(merged.highlights).not.toBe(source.highlights)
    expect(merged.status).toBe(TravelPlanStatus.Ready)
    highlights.push('後からの変更')
    expect(merged.highlights).toEqual([])
    expect(source.description).toBe('保持する説明')
    expect(source.highlights).toEqual(['美術館'])
    expect(source.status).toBe(TravelPlanStatus.Draft)
    const copy = TravelPlan.merge(source, {})
    expect(copy).not.toBe(source)
    expect(copy.highlights).not.toBe(source.highlights)
  })

  it('runtime の余分な id / field と inherited property は変更として適用しない', () => {
    const source = TravelPlan.create(values)
    const changes = Object.assign(Object.create({ title: TravelPlanTitle.parse('継承した値'), description: undefined }), {
      id: 'different-id', extra: 'ignored', destination: '京都',
    })
    const merged = TravelPlan.merge(source, changes)
    expect(merged.id).toBe(source.id)
    expect(merged.title).toBe(source.title)
    expect(merged.destination).toBe('京都')
    expect(Object.hasOwn(merged, 'description')).toBe(false)
    expect(Object.hasOwn(merged, 'extra')).toBe(false)
  })

  it.each(['title', 'destination', 'startDate', 'endDate', 'highlights', 'status'])('必須 %s の own undefined は source を変更せず拒否する', (field) => {
    const source = TravelPlan.create(values)
    const snapshot = structuredClone(source)
    expect(() => TravelPlan.merge(source, { [field]: undefined } as TravelPlanChanges)).toThrow(TypeError)
    expect(source).toEqual(snapshot)
  })
})
