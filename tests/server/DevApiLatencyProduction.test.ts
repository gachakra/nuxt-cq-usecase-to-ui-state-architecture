import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createEvent } from 'h3'
import { afterEach, expect, it, vi } from 'vitest'

import middleware from '../../server/middleware/DevApiLatency'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

it('Production は実行時 NODE_ENV / opt-in 設定によらず待機しない', async () => {

  vi.useFakeTimers()
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('CI', '')
  vi.stubEnv('DEV_API_DELAY_MS', '3000')

  const request = new IncomingMessage(new Socket())
  request.url = '/api/travel-plans'
  const event = createEvent(request, new ServerResponse(request))

  await middleware(event)
  expect(vi.getTimerCount()).toBe(0)
})
