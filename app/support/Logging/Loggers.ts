/**
 * CQ 等の Architecture vocabulary を知らない、caller-owned な log header。
 *
 * metadata は明示的に選んだ scalar に限定する。Input / Output / HTTP body を
 * 自動的に含めず、値の開示可否は caller と出力先の policy が所有する。
 */
export interface LogContext {

  readonly title: string

  readonly metadata?: Readonly<Record<string, string | number | boolean | undefined>>
}

const maxCauseDepth = 64

/**
 * process-local な出力と、Architecture-independent な Error trace formatting。
 * Vue / Nuxt instance や DOM を要求せず、Nitro / SSR / browser で利用できる。
 * import.meta flags は利用可能な場合だけ参照し、未定義なら runtime 判定へ fallback する。
 *
 * server と development client は console へ出力し、production client は
 * formatting 前に終了する。この Logger 以外の console.* は変更しない。
 * public operation は best-effort / no-throw とし、sink / formatting の失敗が
 * caller の Error、result、reactive lifecycle を置き換えない。
 */
export const Loggers = {

    /**
     * native wrapper を含む実際の cause chain を、一つの文字列・一回の sink call で出力する。
     *
     * 循環と過大な深さでは打ち切りを明記する。non-Error cause と stack 不在も扱い、
     * Error instance を変更しない。direct UseCase caller も同じ format を再利用できる。
     */
    error(error: Error, context?: LogContext): void {
      try {
        if (!isEnabled()) {
          return
        }

        const output = [formatHeader(context), formatCauseChain(error)].join('\n\n')
        console.error(output)
      }
      catch {
      // log の失敗を再度 log すると再帰し得るため、元の処理へ伝播させず終了する。
      }
    },

    /**
     * caller が選んだ event と scalar metadata のみを出力する。
     *
     * Error trace や operation の入出力を暗黙に付加しない。
     */
    debug(context: LogContext): void {
      try {
        if (!isEnabled()) {
          return
        }

        console.debug(formatHeader(context))
      }
      catch {
      // debug 出力の失敗によって caller の reaction を中断しない。
      }
    },
} as const

/**
 * Nuxt の compile-time flags を優先し、plain runtime では browser の存在で判断する。
 * 未知の client environment は development とみなさず、出力を無効にする。
 */
function isEnabled(): boolean {
  const isClient = import.meta.client ?? (typeof window !== 'undefined')
  const isDevelopment = import.meta.dev ?? import.meta.env?.DEV ?? false

  return !isClient || isDevelopment
}

function formatHeader(context?: LogContext): string {

  const runtime = (import.meta.client ?? (typeof window !== 'undefined')) ? 'client' : 'server'
  const lines = [context?.title ?? 'Operation failed']

  for (const [key, value] of Object.entries(context?.metadata ?? {})) {
    if (value !== undefined) {
      lines.push(`${key}: ${value}`)
    }
  }

  lines.push(`runtime: ${runtime}`)
  return lines.join('\n')
}

/**
 * 再帰を避け、non-Error object が間にあっても native cause の経路を辿る。
 */
function formatCauseChain(error: Error): string {

  const blocks: string[] = []
  const visited = new Set<object>()
  let current: unknown = error

  for (let depth = 0; depth < maxCauseDepth; depth += 1) {
    const isObject = current !== null
        && (typeof current === 'object' || typeof current === 'function')

    if (isObject) {
      const reference = current as object

      if (visited.has(reference)) {
        blocks.push('[Circular cause]')
        return blocks.join('\n\n')
      }

      visited.add(reference)
    }

    blocks.push(current instanceof Error
        ? formatErrorBlock(current)
        : `[Non-Error cause]\n${formatValue(current)}`)

    if (!isObject || !Reflect.has(current as object, 'cause')) {
      return blocks.join('\n\n')
    }

    current = readProperty(current, 'cause')
  }

  blocks.push(`[Cause chain truncated after ${maxCauseDepth} entries]`)
  return blocks.join('\n\n')
}

function formatErrorBlock(error: Error): string {

  const constructorName = readProperty(readProperty(error, 'constructor'), 'name')
  const name = readProperty(error, 'name')
  const displayName = nonEmptyString(constructorName) ?? nonEmptyString(name) ?? 'Error'
  const message = nonEmptyString(readProperty(error, 'message')) ?? 'Unknown error'
  const stack = nonEmptyString(readProperty(error, 'stack'))
  const header = `${nonEmptyString(name) ?? 'Error'}: ${message}`

  // V8 / H3 の stack header は title / message と重複する。独自 stack はそのまま残す。
  const frames = stack === header
      ? undefined
      : stack?.startsWith(`${header}\n`)
          ? stack.slice(header.length + 1)
          : stack

  return [`[${displayName}]`, message, frames]
      .filter(value => value !== undefined)
      .join('\n')
}

/**
 * custom getter の失敗でも、取得できる diagnostic 情報の formatting を続ける。
 */
function readProperty(value: unknown, key: string): unknown {

  try {
    if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
      return Reflect.get(value, key)
    }
  }
  catch {
    // uninspectable property は generic fallback へ委ねる。
  }

  return undefined
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function formatValue(value: unknown): string {
  try {
    return typeof value === 'object' && value !== null
        ? JSON.stringify(value) ?? '[Unserializable cause]'
        : String(value)
  }
  catch {
    return '[Unserializable cause]'
  }
}
