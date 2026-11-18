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

describe('DateTimes.parseYmdAsUtcDate', () => {
  it.each([
    ['0001-01-01', '0001-01-01T00:00:00.000Z'],
    ['0096-02-29', '0096-02-29T00:00:00.000Z'],
    ['2026-10-11', '2026-10-11T00:00:00.000Z'],
    ['9999-12-31', '9999-12-31T00:00:00.000Z'],
  ])('%s を年の補正なく UTC 00:00 へ変換する', (value, expected) => {
    expect(DateTimes
        .parseYmdAsUtcDate(value)
        .toISOString()).toBe(expected)
  })

  it.each([
    ['2026-10-11', YmdFormat.Hyphen],
    ['2026/10/11', YmdFormat.Slash],
    ['20261011', YmdFormat.Compact],
  ] as const)('%s の明示形式を UTC Date へ変換する', (value, format) => {
    expect(DateTimes
        .parseYmdAsUtcDate(value, format)
        .toISOString()).toBe('2026-10-11T00:00:00.000Z')
  })

  it.each(['2026-02-30', '0000-01-01', '2026/10/11', '2026-10-11T00:00:00Z', '2026-10-11\n'])('不正な %j を繰り上げたり暗黙変換しない', (value) => {
    expect(() => DateTimes.parseYmdAsUtcDate(value)).toThrow(RangeError)
  })
})

describe('DateTimes.differenceInUtcCalendarDays', () => {
  it.each([
    ['2026-10-11', '2026-10-11', 0],
    ['2026-10-11', '2026-10-14', 3],
    ['2026-10-14', '2026-10-11', -3],
    ['2024-02-28', '2024-03-01', 2],
    ['2026-12-31', '2027-01-01', 1],
    ['0099-12-31', '0100-01-01', 1],
    // New York の DST 開始日と、Apia の local calendar で失われた日付を含む。
    ['2026-03-08', '2026-03-09', 1],
    ['2011-12-29', '2011-12-31', 2],
  ] as const)('%s → %s の日数差は %i（開始日を加算しない）', (
      start,
      end,
      expected
  ) => {
    expect(DateTimes.differenceInUtcCalendarDays(
        DateTimes.parseYmdAsUtcDate(start),
        DateTimes.parseYmdAsUtcDate(end),
    )).toBe(expected)
  })

  it('経過時間ではなく UTC 年月日で比較し、入力 Date を変更しない', () => {
    const start = new Date('2026-10-11T23:59:00Z')
    const end = new Date('2026-10-12T00:01:00Z')
    const originalStart = start.getTime()
    const originalEnd = end.getTime()
    expect(DateTimes.differenceInUtcCalendarDays(start, end)).toBe(1)
    expect(start.getTime()).toBe(originalStart)
    expect(end.getTime()).toBe(originalEnd)
    expect(DateTimes.differenceInUtcCalendarDays(new Date('2026-10-12T23:59:00Z'), end)).toBe(0)
  })

  it('offset 付きの入力も UTC 暦日で比較し、23時間を丸める計算にはしない', () => {
    const start = new Date('2026-03-07T23:00:00-08:00')
    const end = new Date('2026-03-08T23:00:00-07:00')
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23)
    expect(DateTimes.differenceInUtcCalendarDays(start, end)).toBe(1)
  })

  it('どちらかの Date が不正なら NaN を返さず RangeError にする', () => {
    const valid = DateTimes.parseYmdAsUtcDate('2026-10-11')
    expect(() => DateTimes.differenceInUtcCalendarDays(new Date(NaN), valid)).toThrow(RangeError)
    expect(() => DateTimes.differenceInUtcCalendarDays(valid, new Date(NaN))).toThrow(RangeError)
  })
})

describe('DateTimes.formatYmd', () => {

  const options: Intl.DateTimeFormatOptions = {
      timeZone:        'Asia/Tokyo',
      calendar:        'gregory',
      numberingSystem: 'latn',
      year:            'numeric',
      month:           '2-digit',
      day:             '2-digit',
  }

  it.each(['ja-JP', 'en-US'])('locale %s の表示順に依存せず YYYY-MM-DD に組み立てる', (locale) => {
    const formatter = new Intl.DateTimeFormat(locale, options)
    expect(DateTimes.formatYmd(new Date('2026-11-04T15:00:00Z'), formatter)).toBe('2026-11-05')
  })

  it('指定 Formatter の timezone に従い、UTC と東京の暦日を区別する', () => {
    const instant = new Date('2026-11-04T15:00:00Z')
    const utcFormatter = new Intl.DateTimeFormat('ja-JP', { ...options, timeZone: 'UTC' })
    const tokyoFormatter = new Intl.DateTimeFormat('ja-JP', options)
    expect(DateTimes.formatYmd(instant, utcFormatter)).toBe('2026-11-04')
    expect(DateTimes.formatYmd(instant, tokyoFormatter)).toBe('2026-11-05')
  })

  it('Formatter の必要項目・暦・数字体系が不適切なら RangeError にする', () => {
    const date = new Date('2026-11-05T00:00:00Z')
    const missingParts = new Intl.DateTimeFormat('ja-JP', { year: 'numeric' })
    const japaneseCalendar = new Intl.DateTimeFormat('ja-JP', { ...options, calendar: 'japanese' })
    expect(() => DateTimes.formatYmd(date, missingParts)).toThrow(RangeError)
    expect(() => DateTimes.formatYmd(date, japaneseCalendar)).toThrow(RangeError)
  })

  it('不正な Date を RangeError にする', () => {
    const formatter = new Intl.DateTimeFormat('ja-JP', options)
    expect(() => DateTimes.formatYmd(new Date(NaN), formatter)).toThrow(RangeError)
  })
})
