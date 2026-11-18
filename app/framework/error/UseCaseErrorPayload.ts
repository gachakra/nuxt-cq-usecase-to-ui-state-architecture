import type { UseCaseError } from '~/framework/error/UseCaseError'
import { Objects } from '~/support/Object/Objects'
import { TraceId } from '~/support/Tracing/TraceId'

const useCaseErrorPayloadType = 'use-case-error'

/**
 * UseCaseError から browser へ安全に公開できる情報だけを抽出した serializable representation。
 *
 * QueryExecution は Nuxt AsyncData を利用するため、SSR で発生した Error は hydration 時に
 * original class identity / cause chain をそのまま保持できない。そこで Query boundary では、
 * UI が必要とする最小情報だけをこの payload として Error.data に格納する。
 *
 * UseCaseError contract により `code`、`userMessage`、`traceId` は browser-safe
 * であることが保証されるため、この payload はそれらだけをコピーする。
 *
 * diagnostics 用 native message / stack / cause / arbitrary metadata は含めない。
 */
export interface UseCaseErrorPayload {

  readonly code: string

  readonly traceId?: TraceId

  readonly type: typeof useCaseErrorPayloadType

  readonly userMessage: string
}

/**
 * UseCaseErrorPayload の生成・validation operation。
 */
export const UseCaseErrorPayload = {

    /**
     * Concrete UseCaseError から browser-safe な payload を生成する。
     */
    from(error: UseCaseError): UseCaseErrorPayload {

      return {
          code:        error.code,
          traceId:     error.traceId,
          type:        useCaseErrorPayloadType,
          userMessage: error.userMessage,
      }
    },

    /**
     * unknown data がこの Architecture の UseCaseErrorPayload かを検証する。
     *
     * hydration 後の NuxtError.data は class identity を持たない plain data になり得るため、
     * instanceof ではなく explicit discriminator と field type で確認する。
     */
    parse(value: unknown): UseCaseErrorPayload | undefined {
      if (!Objects.isRecord(value)) {
        return undefined
      }

      if (
        value.type !== useCaseErrorPayloadType
        || typeof value.code !== 'string'
        || typeof value.userMessage !== 'string'
      ) {
        return undefined
      }

      const traceId = value.traceId === undefined
        ? undefined
        : TraceId.tryParse(value.traceId)

      if (
        value.traceId !== undefined
        && traceId === undefined
      ) {
        return undefined
      }

      return {
          code:        value.code,
          traceId,
          type:        useCaseErrorPayloadType,
          userMessage: value.userMessage,
      }
    },
} as const
