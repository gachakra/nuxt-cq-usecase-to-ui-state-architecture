import { describe, expect, it } from 'vitest'

import { Numbers } from '~/support/Number/Numbers'

describe('Numbers.isFinite', () => {
  it('0 / 負数 / 小数を含む有限の number を許容する', () => {
    for (const value of [0, -0, -3.5, 3.5, Number.MIN_VALUE, Number.MAX_VALUE]) {
      expect(Numbers.isFinite(value)).toBe(true)
    }
  })

  it('非有限値と number 以外は、暗黙変換せず拒否する', () => {
    const values: unknown[] = [
      NaN, Infinity, -Infinity, undefined, null, false, true, '15000', '', 15_000n,
      Symbol('number'), [], {}, new Number(15_000),
      {
          valueOf() {
            throw new Error('暗黙変換してはいけない')
          }
      },
    ]
    for (const value of values) {
      expect(Numbers.isFinite(value)).toBe(false)
    }
  })
})
