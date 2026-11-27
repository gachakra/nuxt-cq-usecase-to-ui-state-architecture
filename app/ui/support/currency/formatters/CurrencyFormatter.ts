import { JpyCurrencyFormatter } from '~/ui/support/currency/formatters/JpyCurrencyFormatter'

/**
 * UI で金額を表示するための共通書式。現行の日本円表示に統一し、
 * Locale や具体 Formatter の選択を利用側へ公開しない。
 */
export const CurrencyFormatter = {
  /**
   * 表示する数値を現在の書式で整形し、金額の符号を保持する。
   */
  format(amount: number): string {
    return JpyCurrencyFormatter.format(amount)
  },
} as const
