import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Loggers } from '~/support/Logging/Loggers'

beforeEach(() => {
  vi.spyOn(console, 'error')
      .mockImplementation(() => undefined)
  vi.spyOn(console, 'debug')
      .mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Loggers', () => {
  it('formats a full trace in one call without repeating the stack header', () => {
    class RepositoryError extends Error {
    }

    const root = new Error('transport detail')
    const error = new RepositoryError('repository detail', { cause: root })
    error.stack = 'Error: repository detail\n    at repository.ts:1:2'
    root.stack = 'Error: transport detail\n    at transport.ts:3:4'

    Loggers.error(error, {
        title:    'UseCase execution failed',
        metadata: { boundary: 'DirectCaller', useCase: 'FindUseCase', omitted: undefined },
    })

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'UseCase execution failed\nboundary: DirectCaller\nuseCase: FindUseCase\nruntime: server\n\n'
        + '[RepositoryError]\nrepository detail\n    at repository.ts:1:2\n\n'
        + '[Error]\ntransport detail\n    at transport.ts:3:4',
    )
    expect(error.cause).toBe(root)
  })

  it('handles missing stacks and a multiline stack header', () => {
    const root = new Error('without stack')
    root.stack = undefined
    const error = new Error('first line\nsecond line', { cause: root })
    error.stack = 'Error: first line\nsecond line\n    at caller.ts:1:1'

    Loggers.error(error)

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'Operation failed\nruntime: server\n\n'
        + '[Error]\nfirst line\nsecond line\n    at caller.ts:1:1\n\n'
        + '[Error]\nwithout stack',
    )
  })

  it.each(['thrown string', 42, false, null, undefined])('includes a non-Error cause: %s', (cause) => {
    const error = new Error('wrapper', { cause })
    error.stack = undefined

    Loggers.error(error)

    expect(console.error).toHaveBeenCalledOnce()
    expect(vi.mocked(console.error).mock.calls[0]?.[0])
        .toContain(`[Non-Error cause]\n${String(cause)}`)
  })

  it('continues through a non-Error object to an inner native Error', () => {
    const root = new Error('inner native failure')
    root.stack = undefined
    Loggers.error(new Error('outer', { cause: { reason: 'bridge', cause: root } }))

    const output = vi.mocked(console.error).mock.calls[0]?.[0]
    expect(output).toContain('[Non-Error cause]')
    expect(output).toContain('[Error]\ninner native failure')
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('terminates cycles involving Error and non-Error objects', () => {
    const error = new Error('cyclic')
    const cause = { cause: error }
    Object.defineProperty(
        error,
        'cause',
        { value: cause }
    )

    Loggers.error(error)

    const output = vi.mocked(console.error).mock.calls[0]?.[0]
    expect(output).toContain('[Non-Error cause]')
    expect(output).toContain('[Circular cause]')
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('bounds very deep chains and makes truncation visible', () => {
    let error = new Error('root')

    for (let index = 0; index < 1000; index += 1) {
      error = new Error(`level ${index}`, { cause: error })
      error.stack = undefined
    }

    Loggers.error(error)

    const output = vi.mocked(console.error).mock.calls[0]?.[0] as string
    expect(output.match(/\[Error\]/g)).toHaveLength(64)
    expect(output).toContain('[Cause chain truncated after 64 entries]')
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('handles a non-Error cause whose own object graph is circular', () => {
    const cause: Record<string, unknown> = {}
    cause.cause = cause

    Loggers.error(new Error('wrapper', { cause }))

    const output = vi.mocked(console.error).mock.calls[0]?.[0]
    expect(output).toContain('[Non-Error cause]\n[Unserializable cause]')
    expect(output).toContain('[Circular cause]')
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('uses fallbacks when custom diagnostic properties cannot be read', () => {
    const error = new Error('detail')
    error.stack = undefined
    Object.defineProperty(
        error,
        'constructor',
        {
            get: () => {
              throw new Error('getter failed')
            }
        }
    )
    Object.defineProperty(
        error,
        'name',
        { value: undefined }
    )
    Object.defineProperty(
        error,
        'message',
        {
            get: () => {
              throw new Error('getter failed')
            }
        }
    )

    expect(() => Loggers.error(error)).not.toThrow()
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'Operation failed\nruntime: server\n\n[Error]\nUnknown error',
    )
  })

  it('does not propagate sink failures', () => {
    vi.mocked(console.error)
        .mockImplementation(() => {
          throw new Error('sink failed')
        })
    vi.mocked(console.debug)
        .mockImplementation(() => {
          throw new Error('sink failed')
        })

    expect(() => Loggers.error(new Error('original'))).not.toThrow()
    expect(() => Loggers.debug({ title: 'reaction' })).not.toThrow()
  })

  it('disables production client logging before reading trace or metadata', () => {
    vi.stubGlobal('window', {})
    vi.stubEnv('DEV', false)
    const inspect = vi.fn(() => {
      throw new Error('must not inspect')
    })
    const error = new Error('private detail')
    Object.defineProperty(
        error,
        'stack',
        { get: inspect }
    )
    const context = {
        title: 'private title', get metadata() {
          return inspect()
        }
    }

    Loggers.error(error, context)
    Loggers.debug(context)

    expect(inspect).not.toHaveBeenCalled()
    expect(console.error).not.toHaveBeenCalled()
    expect(console.debug).not.toHaveBeenCalled()
  })

  it('enables development client full trace and debug by default', () => {
    vi.stubGlobal('window', {})
    vi.stubEnv('DEV', true)
    const error = new Error('development detail')
    error.stack = undefined

    Loggers.error(error)
    Loggers.debug({ title: 'reaction', metadata: { boundary: 'Caller' } })

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'Operation failed\nruntime: client\n\n[Error]\ndevelopment detail',
    )
    expect(console.debug).toHaveBeenCalledExactlyOnceWith('reaction\nboundary: Caller\nruntime: client')
  })

  it('enables trusted server output in production', () => {
    vi.stubEnv('DEV', false)

    Loggers.error(new Error('server detail'))
    Loggers.debug({ title: 'server reaction' })

    expect(console.error).toHaveBeenCalledOnce()
    expect(console.debug).toHaveBeenCalledExactlyOnceWith('server reaction\nruntime: server')
  })
})
