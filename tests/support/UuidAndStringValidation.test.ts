import { describe, expect, it } from 'vitest'
import { v4, v7 } from 'uuid'
import { Uuids } from '~/support/Uuid/Uuids'
import { Strings } from '~/support/String/Strings'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

describe('Shared UUID syntax, Domain ID semantics', () => {
  it('受理するのは小文字 canonical UUID v7 だけ', () => {
    const id = v7()
    expect(Uuids.isCanonicalV7(id)).toBe(true)

    for (const invalid of [id.toUpperCase(), v4(), id.slice(1), 100, null, undefined]) {
      expect(Uuids.isCanonicalV7(invalid)).toBe(false)
    }
  })

  it('各 ID は同じ syntax を判定し、Domain 固有の parse contract を保持する', () => {
    const id = v7()
    for (const concept of [TravelPlanId, TravelPlanVisitId, CostEstimateId, PlaceId]) {
      expect(concept.isValid(id)).toBe(true)
      expect(concept.isValid(id.toUpperCase())).toBe(false)
      expect(concept.parse(id)).toBe(id)
      expect(() => concept.parse('invalid')).toThrow(RangeError)
    }
  })
})

describe('Strings.hasTrimmedLengthBetween', () => {
  it('trim 後の長さを inclusive range で検査し、値は書き換えない', () => {
    const value = '  title  '
    expect(Strings.hasTrimmedLengthBetween(value, 5, 5)).toBe(true)
    expect(value).toBe('  title  ')
    expect(Strings.hasTrimmedLengthBetween(value, 6, 10)).toBe(false)
    expect(Strings.hasTrimmedLengthBetween('    ', 1, 120)).toBe(false)
    expect(Strings.hasTrimmedLengthBetween('  ok  ', 1, 2)).toBe(true)
    expect(Strings.hasTrimmedLengthBetween('', 0, 0)).toBe(true)
    expect(Strings.hasTrimmedLengthBetween(123, 1, 120)).toBe(false)
  })
})
