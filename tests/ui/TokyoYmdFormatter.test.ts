import { describe, expect, it } from 'vitest'

import { DateTimes } from '~/support/DateTime/DateTimes'
import { TokyoYmdFormatter } from '~/ui/support/date/formatters/TokyoYmdFormatter'

describe('TokyoYmdFormatter', () => {

  it.each([
    ['2026-11-04T14:59:59Z', '2026-11-04'],
    ['2026-11-04T15:00:00Z', '2026-11-05'],
    ['2026-11-04T23:30:00Z', '2026-11-05'],
    ['2026-12-31T15:00:00Z', '2027-01-01'],
  ])('UTC instant %s から東京の暦日 %s を得る', (instant, expected) => {
    expect(DateTimes.formatYmd(new Date(instant), TokyoYmdFormatter)).toBe(expected)
  })

  it('基準となる locale・calendar・numbering system・timeZone を固定する', () => {
    const options = TokyoYmdFormatter.resolvedOptions()
    expect(options.locale).toBe('ja-JP')
    expect(options.timeZone).toBe('Asia/Tokyo')
    expect(options.calendar).toBe('gregory')
    expect(options.numberingSystem).toBe('latn')
  })
})
