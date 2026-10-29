import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createEvent } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import middleware from '../../server/middleware/DevApiLatency'
import traceMiddleware from '../../server/middleware/TraceId'

function createRequest(path = '/api/travel-plans') {

  const request = new IncomingMessage(new Socket())
  request.url = path
  request.method = 'POST'
  request.headers = { 'content-type': 'application/json', 'x-trace-id': 'latency-test' }

  return createEvent(request, new ServerResponse(request))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('CI', '')
  vi.stubEnv('DEV_API_DELAY_MS', '500')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('開発専用 API 遅延 middleware', () => {
  it.each(['/api', '/api/', '/api/travel-plans', '/api/places?search=test'])('%s は指定時間だけ待機する', async (path) => {
    const completion = vi.fn()
    const operation = middleware(createRequest(path)).then(completion)

    expect(vi.getTimerCount()).toBe(1)
    await vi.advanceTimersByTimeAsync(499)
    expect(completion).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await operation
    expect(completion).toHaveBeenCalledOnce()
  })

  it.each([
    '/', '/plans', '/api-other', '/apix/places', '/API/places',
    '/_nuxt/app.js', '/favicon.ico', '/__nuxt_devtools__', '/%61pi/places',
    '/plans?next=/api/places',
  ])('%s は API prefix の対象外', async (path) => {
    await middleware(createRequest(path))
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([
    undefined, '', '0', '-1', '1.5', 'NaN', 'Infinity', ' 500', '500 ',
    '1e3', '0x10', '+500', '500ms', '3001', '999999999999999999999999',
  ])('設定 %s は待機しない', async (value) => {
    vi.stubEnv('DEV_API_DELAY_MS', value)
    await middleware(createRequest())
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['1', '3000', '000500'])('設定 %s は安全な整数として受理する', async (value) => {
    vi.stubEnv('DEV_API_DELAY_MS', value)
    const operation = middleware(createRequest())
    expect(vi.getTimerCount()).toBe(1)
    await vi.advanceTimersByTimeAsync(Number(value))
    await operation
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['true', '1', 'false', '0'])('CI=%s が設定されていれば opt-in でも無効', async (value) => {
    vi.stubEnv('CI', value)
    await middleware(createRequest())
    expect(vi.getTimerCount()).toBe(0)
  })

  it('未設定の CI は通常のローカル開発として扱う', async () => {
    vi.stubEnv('CI', undefined)
    const operation = middleware(createRequest())
    expect(vi.getTimerCount()).toBe(1)
    await vi.runAllTimersAsync()
    await operation
  })

  it('同時 request の timer を直列化しない', async () => {
    const completion = vi.fn()
    const operations = ['/api/places', '/api/travel-plans']
        .map(path => middleware(createRequest(path)).then(completion))

    expect(vi.getTimerCount()).toBe(2)
    await vi.advanceTimersByTimeAsync(500)
    await Promise.all(operations)
    expect(completion).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('raw URL / body / status / header / trace context を変更しない', async () => {
    const event = createRequest('/api/travel-plans/id%3Fother?test=1')
    const body = { plan_title: '待機しても変えない' }
    event._requestBody = JSON.stringify(body)
    event.node.res.statusCode = 422
    traceMiddleware(event)

    const headers = event.node.res.getHeaders()
    const traceId = event.context.traceId
    const operation = middleware(event)
    await vi.runAllTimersAsync()
    await operation

    expect(event.node.req.url).toBe('/api/travel-plans/id%3Fother?test=1')
    expect(event._requestBody).toBe(JSON.stringify(body))
    expect(event.node.req.method).toBe('POST')
    expect(event.node.res.statusCode).toBe(422)
    expect(event.node.res.getHeaders()).toEqual(headers)
    expect(event.context.traceId).toBe(traceId)
  })
})
