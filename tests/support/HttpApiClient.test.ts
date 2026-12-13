import { describe, expect, it, vi } from 'vitest'
import { z, ZodError } from 'zod'

import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'
import { ApiError } from '~/support/Http/errors/ApiError'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { AppError } from '~/framework/error/AppError'

describe('HttpApiClient', () => {
  it('requestSchema の parse output を実際の HTTP body に使う', async () => {
    const transport = vi.fn(async () => ({ body: { ok: true }, traceId: undefined }))
    const client = new HttpApiClient(transport)
    const requestSchema = z.string()
        .transform(value => ({ title: value.trim() }))

    await client.request('/plans', {
      body:   '  title  ',
      method: HttpMethod.Patch,
      requestSchema,
    })

    expect(transport).toHaveBeenCalledExactlyOnceWith('/plans', {
      body:   { title: 'title' },
      method: HttpMethod.Patch,
    })
  })

  it('request contract 違反なら送信せず original ZodError を cause に保持する', async () => {
    const transport = vi.fn(async () => ({ body: undefined, traceId: undefined }))
    const client = new HttpApiClient(transport)

    const failure = await client
        .request('/plans', {
          body:          'invalid' as unknown as number,
          requestSchema: z.number(),
        })
        .catch(error => error)

    expect(transport).not.toHaveBeenCalled()
    expect(failure).toBeInstanceOf(ApiRequestSchemaContractError)
    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).not.toBeInstanceOf(AppError)
    expect(failure.cause).toBeInstanceOf(ZodError)
  })

  it('responseSchema の parse output を返す', async () => {
    const client = new HttpApiClient(async () => ({ body: { count: '3' }, traceId: undefined }))
    const responseSchema = z.object({ count: z.coerce.number() })

    await expect(client.request('/plans', { responseSchema })).resolves.toEqual({ count: 3 })
  })

  it('response contract 違反なら original ZodError を cause に保持する', async () => {
    const client = new HttpApiClient(async () => ({ body: { count: 'invalid' }, traceId: undefined }))

    const failure = await client
        .request('/plans', {
          responseSchema: z.object({ count: z.number() }),
        })
        .catch(error => error)

    expect(failure).toBeInstanceOf(ApiResponseSchemaContractError)
    expect(failure.cause).toBeInstanceOf(ZodError)
  })

  it.each([
    { statusCode: 404, expectedStatus: 404 },
    { status: 599, expectedStatus: 599 },
    { expectedStatus: undefined },
  ])('transport failure を status $expectedStatus とともに正規化する', async ({
    statusCode,
    status,
    expectedStatus
  }) => {
    const original = Object.assign(new Error('transport failure'), { statusCode, status })
    const client = new HttpApiClient(async () => {
      throw original
    })

    const failure = await client
        .request('/plans')
        .catch(error => error)

    expect(failure).toBeInstanceOf(HttpApiError)
    expect(failure.status).toBe(expectedStatus)
    expect(failure.cause).toBe(original)
  })

  it('responseSchema がなければ external value をそのまま返す', async () => {
    const external = { arbitrary: true }
    const client = new HttpApiClient(async () => ({ body: external, traceId: undefined }))

    await expect(client.request('/plans')).resolves.toBe(external)
  })
})
