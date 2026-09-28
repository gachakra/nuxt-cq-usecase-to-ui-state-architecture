import { describe, expect, it, vi } from 'vitest'

import { Errors } from '~/support/Error/Errors'
import { Loggers } from '~/support/Logging/Loggers'
import { Objects } from '~/support/Object/Objects'
import { TraceId } from '~/support/Tracing/TraceId'

describe('support utilities', () => {
  it('TraceId を boundary で正規化する', () => {
    expect(TraceId.parse(' trace-123 ')).toBe('trace-123')
    expect(TraceId.tryParse('   ')).toBeUndefined()
    expect(TraceId.tryParse(undefined)).toBeUndefined()
  })

  it('native Error と transport error shape から message を抽出する', () => {
    expect(Errors.message(new Error('native failure'))).toBe('native failure')
    expect(Errors.message({
      data: { message: 'transport failure' },
    })).toBe('transport failure')
  })

  it('cause を辿り、循環する object graph でも停止する', () => {
    const root = new Error('root failure')
    const nested: Record<string, unknown> = { cause: root }
    const cyclic: Record<string, unknown> = { cause: nested }

    Object.defineProperty(root, 'cause', { value: cyclic })

    expect(Errors.message(cyclic)).toBe('root failure')
    expect(Errors.traceId(cyclic)).toBeUndefined()
  })

  it('cause chain に含まれる native Error を一度ずつ返す', () => {
    const root = new Error('root')
    const middle = new Error('middle', { cause: root })
    const outer = new Error('outer', { cause: middle })

    expect(Errors.causeChain(outer)).toEqual([outer, middle, root])
  })

  it('Loggers.error で cause chain の全 stack を一つの entry に出力する', () => {
    const root = new Error('root')
    const outer = new Error('outer', { cause: root })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    root.stack = 'Error: root\n    at root.ts:1:1'
    outer.stack = 'Error: outer\n    at outer.ts:1:1'

    Loggers.error(outer)

    expect(consoleError).toHaveBeenCalledOnce()
    expect(consoleError).toHaveBeenCalledWith(
      'Error: outer\n    at outer.ts:1:1\n'
      + 'Caused by:\nError: root\n    at root.ts:1:1',
    )

    consoleError.mockRestore()
  })

  it('plain object だけを Record として判定する', () => {
    expect(Objects.isRecord({ value: true })).toBe(true)
    expect(Objects.isRecord([])).toBe(false)
    expect(Objects.isRecord(null)).toBe(false)
  })
})
