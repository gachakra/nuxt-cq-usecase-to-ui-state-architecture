import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { describe, expect, it } from 'vitest'

import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { AppError } from '~/framework/error/AppError'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'

const values: TravelPlan = {
  id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
  title:       TravelPlanTitle.parse('秋の旅'),
  destinationRegionIds: [RegionId.Shikoku],
  startDate:   '2026-10-11',
  endDate:     '2026-10-14',
  highlights:  ['美術館'],
  visits:      [],
}

describe('TravelPlan の値構築', () => {
  const placeId = PlaceId.parse('01a16700-0000-7000-8000-000000000001')

  it('行き先の選択順と範囲外 Spot を保ち、行き先配列を共有しない', () => {
    const selected = [RegionId.Chugoku, RegionId.Shikoku]
    const visit = { id: TravelPlanVisitId.parse(placeId), travelPlanId: values.id, placeId }
    const created = TravelPlan.create({ ...values, destinationRegionIds: selected, visits: [visit] })

    selected.reverse()
    expect(created.destinationRegionIds).toEqual([RegionId.Chugoku, RegionId.Shikoku])
    expect(created.visits).toEqual([visit])
  })

  it.each([
    { regionIds: [] },
    { regionIds: ['kansai', 'kansai'] },
    { regionIds: ['unknown'] },
    { regionIds: [placeId] },
  ])('空・重複・未知・Spot の行き先 $regionIds を拒否する', ({ regionIds }) => {
    expect(() => TravelPlan.create({ ...values, destinationRegionIds: regionIds as RegionId[] }))
        .toThrow(expect.objectContaining({ code: TravelPlanInvariantErrorCode.InvalidDestinationRegions }))
  })

  it('Region ID の訪問予定は拒否する', () => {
    const visit = {
      id:           TravelPlanVisitId.parse(placeId),
      travelPlanId: values.id,
      placeId:      RegionId.Kansai as unknown as PlaceId,
    }
    expect(() => TravelPlan.create({ ...values, visits: [visit] }))
        .toThrow(expect.objectContaining({ code: TravelPlanInvariantErrorCode.InvalidVisitPlace }))
  })

  it('Visit の配列と各 object をコピーし、呼び出し元の変更から Domain 値を隔離する', () => {
    const visit = { id: TravelPlanVisitId.parse(placeId), travelPlanId: values.id, placeId }
    const source = { ...values, visits: [visit] }
    const created = TravelPlan.create(source)
    expect(created.visits).toEqual(source.visits)
    expect(created.visits).not.toBe(source.visits)
    expect(created.visits[0]).not.toBe(visit)
    source.visits.pop()
    visit.placeId = PlaceId.parse('01a16700-0000-7000-8000-000000000002')
    expect(created.visits).toEqual([{ id: TravelPlanVisitId.parse(placeId), travelPlanId: values.id, placeId }])
  })

  it.each([
    {
      visits: [{ id: TravelPlanVisitId.parse(placeId), travelPlanId: TravelPlanId.parse('01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af'), placeId }],
      code:   TravelPlanInvariantErrorCode.VisitParentMismatch
    },
    {
      visits: [{ id: TravelPlanVisitId.parse(placeId), travelPlanId: values.id, placeId }, { id: TravelPlanVisitId.parse(placeId), travelPlanId: values.id, placeId }],
      code:   TravelPlanInvariantErrorCode.DuplicateVisit
    },
  ])('親の不一致と現在の Visit identity の重複を code $code で区別する', ({ visits, code }) => {
    const failure = (() => {
      try {
        TravelPlan.create({ ...values, visits })
      }
      catch (error) {
        return error
      }
    })()
    expect(failure).toBeInstanceOf(TravelPlanInvariantError)
    expect(failure).toBeInstanceOf(DomainInvariantError)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure).toMatchObject({ code })
    expect((failure as TravelPlanInvariantError).message).toBe(
        code === TravelPlanInvariantErrorCode.DuplicateVisit
            ? 'A place must occur only once in the current visit model.'
            : 'A visit must belong to its parent plan.',
    )
    expect(failure).not.toHaveProperty('userMessage')
  })

  it.each([{}, { description: undefined }, { description: '補足' }])('create は %j の presence を保ち、配列を共有しない', (description) => {
    const source = Object.freeze({ ...values, ...description, highlights: Object.freeze(['美術館']) })
    const created = TravelPlan.create(source)
    expect(created).toEqual(source)
    expect(created).not.toBe(source)
    expect(created.highlights).not.toBe(source.highlights)
    expect(Object.hasOwn(created, 'description')).toBe(Object.hasOwn(source, 'description'))
  })

  it('Place を伴う構築は nested Place / Visit / 配列を独立してcopyする', () => {
    const place = { id: placeId, name: '清水寺', locality: '京都市東山区', regionId: 'kansai' as const }
    const visit = { id: TravelPlanVisitId.parse(placeId), travelPlanId: values.id, placeId, place }
    const source = { ...values, visits: [visit] }
    const created = TravelPlan.createWithPlaces(source)
    expect(created.visits[0]).not.toBe(visit)
    expect(created.visits[0]!.place).not.toBe(place)
    expect(created.highlights).not.toBe(source.highlights)
    place.name = '外から変更'
    source.visits.pop()
    expect(created.visits).toHaveLength(1)
    expect(created.visits[0]!.place.name).toBe('清水寺')
  })

  it.each([
    {
      parent:    '01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af',
      duplicate: false,
      mismatch:  false,
      code:      TravelPlanInvariantErrorCode.VisitParentMismatch
    },
    { parent: values.id, duplicate: true, mismatch: false, code: TravelPlanInvariantErrorCode.DuplicateVisit },
    { parent: values.id, duplicate: false, mismatch: true, code: TravelPlanInvariantErrorCode.VisitPlaceMismatch },
  ])('Place を伴う構築でも invariant $code を維持する', ({ parent, duplicate, mismatch, code }) => {
    const visit = {
      id:           TravelPlanVisitId.parse(placeId),
      travelPlanId: TravelPlanId.parse(parent),
      placeId,
      place:        {
        id:       mismatch ? PlaceId.parse('01a16700-0000-7000-8000-000000000002') : placeId,
        name:     '清水寺',
        locality: '京都',
        regionId: RegionId.Kansai,
      },
    }
    expect(() => TravelPlan.createWithPlaces({ ...values, visits: duplicate ? [visit, visit] : [visit] }))
        .toThrow(expect.objectContaining({ code }))
  })

})

it('同じVisit IDを異なるPlaceへ重複使用したDomain値を拒否する', () => {
  const placeId = PlaceId.parse('01a16700-0000-7000-8000-000000000001')
  const id = TravelPlanVisitId.parse(placeId)
  expect(() => TravelPlan.create({
    ...values,
    visits: [
      { id, travelPlanId: values.id, placeId },
      { id, travelPlanId: values.id, placeId: PlaceId.parse('01a16700-0000-7000-8000-000000000002') },
    ],
  })).toThrow(expect.objectContaining({ code: TravelPlanInvariantErrorCode.DuplicateVisitId }))
})

describe('TravelPlanTitle invariant', () => {
  it('trim 後の1文字・80文字を受理する', () => {
    expect(TravelPlanTitle.parse(' 旅 ')).toBe('旅')
    expect(TravelPlanTitle.parse(' ' + 'a'.repeat(80) + ' ')).toBe('a'.repeat(80))
  })

  it.each(['', '   ', 'a'.repeat(81)])('不正な長さを typed invariant として通知する', value => {
    expect(() => TravelPlanTitle.parse(value)).toThrow(TravelPlanInvariantError)
    expect(() => TravelPlanTitle.parse(value)).toThrow(expect.objectContaining({
      code: TravelPlanInvariantErrorCode.InvalidTitleLength,
    }))
  })
})
