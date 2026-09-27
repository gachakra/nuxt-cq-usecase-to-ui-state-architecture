import type { UseCaseError } from '~/framework/error/UseCaseError'

const useCaseErrorPayloadType = 'use-case-error'

/**
 * UseCaseError から browser へ安全に公開できる情報だけを抽出した serializable representation。
 *
 * QueryExecution は Nuxt AsyncData を利用するため、SSR で発生した Error は hydration 時に
 * original class identity / cause chain をそのまま保持できない。そこで Query boundary では、
 * UI が必要とする最小情報だけをこの payload として Error.data に格納する。
 *
 * diagnostics 用 message / stack / arbitrary metadata は含めない。Application Error code と
 * traceId を browser へ公開してよいことが確認できる場合のみ、この contract に保持する。
 */
export interface UseCaseErrorPayload {

  readonly code: string

  readonly traceId?: string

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
      code: error.code,
      traceId: error.traceId,
      type: useCaseErrorPayloadType,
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

    if (!isRecord(value)) {
      return undefined
    }

    if (
      value.type !== useCaseErrorPayloadType
      || typeof value.code !== 'string'
      || typeof value.userMessage !== 'string'
    ) {
      return undefined
    }

    if (
      value.traceId !== undefined
      && typeof value.traceId !== 'string'
    ) {
      return undefined
    }

    return {
      code: value.code,
      traceId: value.traceId,
      type: useCaseErrorPayloadType,
      userMessage: value.userMessage,
    }
  },
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
}
