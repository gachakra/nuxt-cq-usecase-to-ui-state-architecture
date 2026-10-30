declare const finiteNumber: unique symbol

/**
 * 有限性を確認済みの number を区別する内部の型 marker。実値への property 追加は行わない。
 * false 側でも NaN / Infinity は number のままなので、number 全体を除外しないために区別する。
 */
type FiniteNumber = number & { readonly [finiteNumber]: true }

/**
 * 数値の検査を行う domain-agnostic utility。単位や用途ごとの範囲制約は呼び出し側が所有する。
 */
export const Numbers = {
    /**
     * 値が有限の number かを判定する。0 / 負数 / 小数も許容する。
     * NaN / ±Infinity と number 以外は false。数値文字列や boxed Number の変換は行わない。
     */
    isFinite(value: unknown): value is FiniteNumber {
      return typeof value === 'number' && Number.isFinite(value)
    },
} as const
