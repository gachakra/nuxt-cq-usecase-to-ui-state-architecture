import { createError } from 'h3'

import { UseCaseError } from '~/framework/error/UseCaseError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'

const queryExecutionErrorMessage = 'QueryUseCase execution failed.'

/**
 * QueryUseCase が投げた Error を Nuxt AsyncData が安全に保持できる Error へ正規化する。
 *
 * Nuxt useAsyncData は handler rejection を内部で createError() に通すため、
 * QueryExecution.error では Concrete UseCaseError の class identity を保持できない。
 * さらに SSR hydration を跨ぐ場合、original cause は browser payload の contract にできない。
 *
 * この boundary では次を分離する。
 *
 * - cause: 同一 runtime 内の diagnostics / stack trace 用に original Error を保持する。
 * - data: hydration を越えて必要な browser-safe 情報だけを保持する。
 *
 * 予期しない Error の message / stack は data へ格納せず、browser へ公開しない。
 */
export function createQueryExecutionError(
  error: unknown,
): ReturnType<typeof createError> {

  if (error instanceof UseCaseError) {
    return createError({
      cause: error,
      data: UseCaseErrorPayload.from(error),
      message: queryExecutionErrorMessage,
    })
  }

  return createError({
    cause: error,
    message: queryExecutionErrorMessage,
  })
}
