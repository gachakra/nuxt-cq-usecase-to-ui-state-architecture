/**
 * string の検査・正規化を行う domain-agnostic utility。
 */
export const Strings = {

  /**
   * unknown value が非空の string なら trim して返す。
   *
   * @param value 検査・正規化する値。
   * @returns trim 済みの非空文字列。string でないか空文字列なら undefined。
   */
  trimNonEmptyOrUndefined(value: unknown): string | undefined {

    if (typeof value !== 'string') {
      return undefined
    }

    const trimmed = value.trim()
    return trimmed === '' ? undefined : trimmed
  },
} as const
