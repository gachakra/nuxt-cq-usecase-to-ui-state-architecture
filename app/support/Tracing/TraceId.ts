declare const traceIdBrand: unique symbol

/**
 * request / operation / distributed trace を相関付ける opaque identifier。
 */
export type TraceId = string & {
  readonly [traceIdBrand]: 'TraceId'
}

/** TraceId の生成・validation operation。 */
export const TraceId = {

  /**
   * 外部から受け取った文字列を正規化して TraceId にする。
   *
   * @throws RangeError 空文字列の場合。
   */
  parse(value: string): TraceId {

    const traceId = TraceId.tryParse(value)

    if (traceId === undefined) {
      throw new RangeError('TraceId must not be empty.')
    }

    return traceId
  },

  /** unknown value が有効な TraceId なら正規化して返す。 */
  tryParse(value: unknown): TraceId | undefined {

    if (typeof value !== 'string') {
      return undefined
    }

    const normalized = value.trim()

    return normalized === ''
      ? undefined
      : normalized as TraceId
  },
} as const
