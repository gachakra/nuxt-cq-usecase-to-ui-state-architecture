/**
 * JavaScript object の構造を安全に検査するための domain-agnostic utility。
 */
export const Objects = {
  /** string key の field を持つ object として検査可能かを判定する。 */
  isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object'
      && value !== null
      && !Array.isArray(value)
  },
} as const
