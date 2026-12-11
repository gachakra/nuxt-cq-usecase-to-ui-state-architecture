import { describe, expect, it } from 'vitest'

import { CurrencyFormatter } from '~/ui/support/currency/formatters/CurrencyFormatter'
import { JpyCurrencyFormatter } from '~/ui/support/currency/formatters/JpyCurrencyFormatter'

describe('JpyCurrencyFormatter', () => {
  it('formats zero and thousands using the existing Japanese JPY display convention', () => {
    expect(JpyCurrencyFormatter.format(0)).toBe('￥0')
    expect(JpyCurrencyFormatter.format(1200)).toBe('￥1,200')
    expect(JpyCurrencyFormatter.format(10000)).toBe('￥10,000')
  })

  it('does not modify the source amount or hide its sign', () => {
    expect(JpyCurrencyFormatter.format(-400)).toBe('-￥400')
    expect(JpyCurrencyFormatter.format(400)).toBe('￥400')
  })
})

describe('CurrencyFormatter', () => {
  it.each([
    [0, '￥0'],
    [1200, '￥1,200'],
    [-400, '-￥400'],
  ])('formats %s using the current currency presentation', (amount, label) => {
    expect(CurrencyFormatter.format(amount)).toBe(label)
  })
})
