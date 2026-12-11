import { describe, expect, it, vi } from 'vitest'

import { Objects } from '~/support/Object/Objects'

describe('Objects.mapOwnProperties', () => {
  it('空の source / mapper では新しい空 object を返す', () => {
    const source = {}
    const result = Objects.mapOwnProperties(source, {})
    expect(result).toEqual({})
    expect(result).not.toBe(source)
    expect(Object.getPrototypeOf(result)).toBeNull()
    expect(Objects.mapOwnProperties({ value: 1 }, {})).toEqual({})
  })

  it('省略と継承を除外し、own undefined と falsy value を保持する', () => {
    class Changes {
      readonly absent?: string

      get inherited(): string {
        throw new Error('inherited getter must not run')
      }

      present: string | undefined = undefined
      zero = 0
      off = false
      empty = ''
      unused = 7
    }

    // optional field が class field emission によって own undefined にならないよう、
    // この fixture では実際の absence を明示する。
    const source = new Changes()
    Reflect.deleteProperty(source, 'absent')
    const absent = vi.fn((value: string | undefined) => value)
    const inherited = vi.fn((value: string) => value)
    const present = vi.fn((value: string | undefined) => value)

    const result = Objects.mapOwnProperties(source, {
      absent,
      inherited,
      present,
      zero:  value => value,
      off:   value => value,
      empty: value => value,
    })

    expect(absent).not.toHaveBeenCalled()
    expect(inherited).not.toHaveBeenCalled()
    expect(present).toHaveBeenCalledExactlyOnceWith(undefined)
    expect(result).toEqual({
      present: undefined,
      zero:    0,
      off:     false,
      empty:   '',
    })
    expect(Object.hasOwn(result, 'present')).toBe(true)
    expect(Object.hasOwn(result, 'absent')).toBe(false)
    expect(Object.hasOwn(result, 'inherited')).toBe(false)
    expect(Object.hasOwn(result, 'unused')).toBe(false)
    expect(source.unused).toBe(7)
    expect(source.present).toBeUndefined()
    expect(result).not.toBe(source)
  })

  it('省略した Object.prototype と同名の key は undefined として読み出せる', () => {
    const source: { toString?: string } = { toString: 'text' }
    Reflect.deleteProperty(source, 'toString')
    const mapper = vi.fn((value: string | undefined) => value?.length ?? 0)

    const result = Objects.mapOwnProperties(source, { toString: mapper })

    expect(mapper).not.toHaveBeenCalled()
    expect(Object.hasOwn(result, 'toString')).toBe(false)
    expect(result.toString?.toFixed(0)).toBeUndefined()
    expect(Reflect.get(result, 'constructor')).toBeUndefined()
    expect(Reflect.get(result, '__proto__')).toBeUndefined()

    source.toString = 'text'
    const mapped = Objects.mapOwnProperties(source, { toString: mapper })
    expect(mapper).toHaveBeenCalledExactlyOnceWith('text')
    expect(Object.hasOwn(mapped, 'toString')).toBe(true)
    expect(mapped.toString?.toFixed(0)).toBe('4')
  })

  it('未マップの Object 標準 member は存在せず、明示的な同名 key は変換できる', () => {
    const result = Objects.mapOwnProperties({ amount: 2 }, { amount: value => value * 2 })
    expect(result.amount).toBe(4)

    for (const key of Object.getOwnPropertyNames(Object.prototype)) {
      expect(Object.hasOwn(result, key)).toBe(false)
      expect(Reflect.get(result, key)).toBeUndefined()
    }

    const mappedMember = Objects.mapOwnProperties({ hasOwnProperty: 2 }, {
      hasOwnProperty: value => value * 2,
    })
    expect(mappedMember.hasOwnProperty).toBe(4)

    const mappedCallable = Objects.mapOwnProperties({ toString: 2 }, {
      toString: value => () => String(value * 2),
    })
    expect(mappedCallable.toString?.()).toBe('4')
  })

  it('union output の各分岐で同名 key の変換と absence を維持する', () => {
    type Source = { kind: string, toString: number, amount: number }
    type Output = { kind: 'text', toString: string } | { kind: 'amount', amount: number }

    const source: Source = { kind: 'text', toString: 2, amount: 5 }
    const text = Objects.mapOwnProperties<Source, Output>(source, {
      kind:     () => 'text',
      toString: value => String(value),
    })
    const amount = Objects.mapOwnProperties<Source, Output>(source, {
      kind:   () => 'amount',
      amount: value => value * 2,
    })

    expect(text.kind).toBe('text')
    expect(text.toString).toBe('2')
    expect(Object.hasOwn(text, 'toString')).toBe(true)
    expect(amount.kind).toBe('amount')
    expect(amount.toString).toBeUndefined()
    expect(Object.hasOwn(amount, 'toString')).toBe(false)
    expect(Object.getPrototypeOf(text)).toBeNull()
    expect(Object.getPrototypeOf(amount)).toBeNull()
  })

  it('this に依存しない mapper を unbound で実行する', () => {
    function mapper(this: void, value: number): number {
      expect(this).toBeUndefined()
      return value * 2
    }

    expect(Objects.mapOwnProperties({ value: 3 }, { value: mapper })).toEqual({ value: 6 })
  })

  it('own value を別の型へ変換しても source / mappers を変更しない', () => {
    const source = Object.freeze({ value: 42 })
    const mapper = vi.fn((value: number) => value.toString())
    const mappers = Object.freeze({ value: mapper })

    expect(Objects.mapOwnProperties(source, mappers)).toEqual({ value: '42' })
    expect(source.value).toBe(42)
    expect(mappers.value).toBe(mapper)
  })

  it('mapper が undefined を返しても own property を生成する', () => {
    const result = Objects.mapOwnProperties({ visitId: 'visit' }, {
      visitId: () => undefined,
    })
    expect(Object.hasOwn(result, 'visitId')).toBe(true)
    expect(result.visitId).toBeUndefined()
  })

  it('継承した mapper と未指定の optional mapper は実行しない', () => {
    class Mappers {
      value(value: number): number {
        throw new Error(`inherited mapper called: ${value}`)
      }
    }
    const optional: { value?: (value: number) => number } = {}

    expect(Objects.mapOwnProperties({ value: 1 }, new Mappers())).toEqual({})
    expect(Objects.mapOwnProperties({ value: 1 }, optional)).toEqual({})
    const omitted: { value?: ((value: number) => number) | undefined } = { value: undefined }
    expect(Objects.mapOwnProperties({ value: 1 }, omitted)).toEqual({})
  })

  it('symbol / number / non-enumerable / getter / __proto__ を安全に処理する', () => {
    const symbol = Symbol('field')
    const getter = vi.fn(() => 4)
    const source = {
      1:             'text',
      [symbol]:      2,
      ['__proto__']: 3,
      get hidden() { return getter() },
    }
    Object.defineProperty(source, 'hidden', { enumerable: false })
    const mappers = {
      1:             (value: string) => value.length,
      [symbol]:      (value: number) => value + 1,
      ['__proto__']: (value: number) => value * 2,
      hidden:        (value: number) => value * 2,
    }
    Object.defineProperty(mappers, 'hidden', { enumerable: false })

    const result = Objects.mapOwnProperties(source, mappers)
    expect(result[1]).toBe(4)
    expect(result[symbol]).toBe(3)
    expect(result.hidden).toBe(8)
    expect(result['__proto__']).toBe(6)
    expect(Object.hasOwn(result, '__proto__')).toBe(true)
    expect(Object.getPrototypeOf(result)).toBeNull()
    expect(Object.getOwnPropertyDescriptor(result, 'hidden')).toEqual({
      value:        8,
      writable:     true,
      enumerable:   true,
      configurable: true,
    })
    expect(getter).toHaveBeenCalledTimes(1)
  })

  it('null prototype の source / mapper も処理する', () => {
    const source = { value: 1 }
    const mappers = { value: (value: number) => value + 1 }
    Object.setPrototypeOf(source, null)
    Object.setPrototypeOf(mappers, null)
    expect(Objects.mapOwnProperties(source, mappers)).toEqual({ value: 2 })
  })

  it('mapper の failure identity を保持する', () => {
    const failure = new Error('mapper failure')

    try {
      Objects.mapOwnProperties({ value: 1 }, {
        value: () => { throw failure },
      })
      expect.unreachable('mapper failure must propagate')
    }
    catch (error) {
      expect(error).toBe(failure)
    }
  })
})
