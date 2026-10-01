import { ZodError } from 'zod'
import type { z } from 'zod'

import type { HttpMethod } from '~/support/Http/HttpMethod'
import { HttpErrors } from '~/support/Http/HttpErrors'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

/**
 * Promise-based HTTP transport の最小 contract。
 *
 * $fetch / ofetch 固有の型は provider 側で閉じ、Client と Context API adapter は
 * URL、method、unknown body / response だけを共有する。
 */
export type HttpApiTransport = (
  request: string,
  options: {
    readonly body?: unknown
    readonly method?: HttpMethod
  },
) => Promise<unknown>

/**
 * requestSchema は body 入力を、responseSchema は外部 response を検証する。
 *
 * request body の入力型は schema.input、戻り値は response schema.output。
 * 未指定 responseSchema の戻り値は unknown とし、Domain 型を推測しない。
 * headers / query を使う operation が生じたら、この公開 options から transport まで
 * 同時に通す。現時点では body のみを検証対象とする。
 */
export interface HttpApiRequestOptions<
  TRequestSchema extends z.ZodType | undefined = undefined,
  TResponseSchema extends z.ZodType | undefined = undefined,
> {

  readonly body?: TRequestSchema extends z.ZodType
    ? NoInfer<z.input<TRequestSchema>>
    : unknown

  readonly method?: HttpMethod

  readonly requestSchema?: TRequestSchema

  readonly responseSchema?: TResponseSchema
}

/**
 * HTTP communication と、その直前・直後の Zod validation を所有する technical boundary。
 *
 * Context が schema を選び、この Client が request body を parse した output を実際に
 * 送信する。response は unknown として受け取り、指定された schema の output を返す。
 * validation failure と transport failure は別の ApiError に正規化し、original
 * Error を cause に残す。Vue / Nuxt の reactive lifecycle は扱わない。
 */
export class HttpApiClient {

  public constructor(private readonly transport: HttpApiTransport) {}

  /**
   * request validation、transport、response validation をこの順序で実行する。
   * request violation 時は transport を呼ばない。
   * HTTP request を発行する操作なので、CQ UseCase の execute と区別して request と呼ぶ。
   */
  public async request<
    TRequestSchema extends z.ZodType | undefined = undefined,
    TResponseSchema extends z.ZodType | undefined = undefined,
  >(
    request: string,
    options: HttpApiRequestOptions<TRequestSchema, TResponseSchema> = {},
  ): Promise<TResponseSchema extends z.ZodType ? z.output<TResponseSchema> : unknown> {

    let body: unknown = options.body

    if (options.requestSchema !== undefined) {
      try {
        body = options.requestSchema.parse(body)
      }
      catch (error) {
        if (error instanceof ZodError) {
          throw new ApiRequestSchemaContractError(error)
        }

        throw error
      }
    }

    let response: unknown

    try {
      response = await this.transport(request, {
        body,
        method: options.method,
      })
    }
    catch (error) {
      throw new HttpApiError(error, HttpErrors.extractStatus(error))
    }

    if (options.responseSchema !== undefined) {
      try {
        response = options.responseSchema.parse(response)
      }
      catch (error) {
        if (error instanceof ZodError) {
          throw new ApiResponseSchemaContractError(error)
        }

        throw error
      }
    }

    return response as TResponseSchema extends z.ZodType
      ? z.output<TResponseSchema>
      : unknown
  }
}
