import { Objects } from '~/support/Object/Objects'
import { TraceId } from '~/support/Tracing/TraceId'

/**
 * Error / error-like value の technical structure を検査する domain-agnostic utility。
 *
 * UseCase 固有の code や UI 表示用 message の意味付けは行わず、cause、native message、
 * transport data、traceId といった汎用的な構造だけを扱う。
 */
export const Errors = {

  /** native Error の cause chain を循環せずに先頭から順に返す。 */
  causeChain(error: Error): readonly Error[] {

    const chain: Error[] = []
    const visited = new Set<Error>()
    let current: Error | undefined = error

    while (current !== undefined && !visited.has(current)) {
      chain.push(current)
      visited.add(current)
      current = current.cause instanceof Error
        ? current.cause
        : undefined
    }

    return chain
  },

  /** native Error、transport data、cause から diagnostic message を抽出する。 */
  message(error: unknown): string | undefined {
    return extractMessage(error, new Set<object>())
  },

  /** Error と transport data の cause chain から trace identifier を抽出する。 */
  traceId(error: unknown): TraceId | undefined {
    return extractTraceId(error, new Set<object>())
  },
} as const

function extractMessage(
  error: unknown,
  visited: Set<object>,
): string | undefined {

  if (typeof error === 'string') {
    return nonEmpty(error)
  }

  if (!Objects.isRecord(error) || visited.has(error)) {
    return undefined
  }

  visited.add(error)

  const message = nonEmpty(error.message)

  if (message !== undefined) {
    return message
  }

  if (Objects.isRecord(error.data)) {
    const dataMessage = nonEmpty(error.data.message)

    if (dataMessage !== undefined) {
      return dataMessage
    }
  }

  return extractMessage(error.cause, visited)
}

function extractTraceId(
  error: unknown,
  visited: Set<object>,
): TraceId | undefined {

  if (!Objects.isRecord(error) || visited.has(error)) {
    return undefined
  }

  visited.add(error)

  const traceId = TraceId.tryParse(error.traceId)

  if (traceId !== undefined) {
    return traceId
  }

  if (Objects.isRecord(error.data)) {
    const dataTraceId = TraceId.tryParse(error.data.traceId)

    if (dataTraceId !== undefined) {
      return dataTraceId
    }
  }

  return extractTraceId(error.cause, visited)
}

function nonEmpty(value: unknown): string | undefined {

  if (typeof value !== 'string') {
    return undefined
  }

  const message = value.trim()

  return message === '' ? undefined : message
}
