import { describe, expect, it } from 'vitest'

import { DateTimes } from '~/support/DateTime/DateTimes'
import { YmdFormat } from '~/support/DateTime/YmdFormat'

describe('DateTimes.isValidYmd', () => {
  it.each([
    '',
    '2026-2-03',
    '2026-02-3',
    '2026/02/03',
    '2026-02-03T00:00:00Z',
    '2026-02-03\n',
    ' 2026-02-03',
    '0000-01-01',
    '10000-01-01',
    '2026-00-01',
    '2026-13-01',
    '2026-01-00',
    '2026-01-32',
    '2026-04-31',
    '2026-02-30',
    '2026-02-29',
    '1900-02-29',
    '2100-02-29',
  ])('形式・実在性が不正な日付 %j を拒否する', (date) => {
    expect(DateTimes.isValidYmd(date)).toBe(false)
  })

  it.each([
    '0001-01-01',
    '0096-02-29',
    '1900-02-28',
    '2000-02-29',
    '2024-02-29',
    '2026-04-30',
    '9999-12-31',
  ])('実在する固定幅の日付 %j を許可する', (date) => {
    expect(DateTimes.isValidYmd(date)).toBe(true)
  })

  it.each([
    { value: '2026-10-09', format: YmdFormat.Hyphen, valid: true },
    { value: '2026/10/09', format: YmdFormat.Slash, valid: true },
    { value: '20261009', format: YmdFormat.Compact, valid: true },
    { value: '2026/10/09', format: YmdFormat.Hyphen, valid: false },
    { value: '2026-10-09', format: YmdFormat.Slash, valid: false },
    { value: '2026-10-09', format: YmdFormat.Compact, valid: false },
    { value: '2024/02/29', format: YmdFormat.Slash, valid: true },
    { value: '2026/02/29', format: YmdFormat.Slash, valid: false },
    { value: '20000229', format: YmdFormat.Compact, valid: true },
    { value: '19000229', format: YmdFormat.Compact, valid: false },
    { value: '2026/2/03', format: YmdFormat.Slash, valid: false },
    { value: '2026109', format: YmdFormat.Compact, valid: false },
    { value: '2026/10/09\n', format: YmdFormat.Slash, valid: false },
    { value: '20261009\n', format: YmdFormat.Compact, valid: false },
  ])('$format の指定で $value を検査する', ({ value, format, valid }) => {
    expect(DateTimes.isValidYmd(value, format)).toBe(valid)
  })

  it('第2引数の literal format を受け付け、省略時は YYYY-MM-DD に限定する', () => {
    expect(DateTimes.isValidYmd('2026/10/09', 'YYYY/MM/DD')).toBe(true)
    expect(DateTimes.isValidYmd('20261009', 'YYYYMMDD')).toBe(true)
    expect(DateTimes.isValidYmd('2026/10/09')).toBe(false)
    expect(DateTimes.isValidYmd('20261009')).toBe(false)
  })

  it('未対応形式は型で拒否し、JavaScript から渡された場合も false にする', () => {
    // @ts-expect-error 任意の format DSL は contract に含めない。
    expect(DateTimes.isValidYmd('09/10/2026', 'DD/MM/YYYY')).toBe(false)
    // @ts-expect-error Object の継承 property も対応形式には含まれない。
    expect(DateTimes.isValidYmd('2026-10-09', 'toString')).toBe(false)
  })
})
