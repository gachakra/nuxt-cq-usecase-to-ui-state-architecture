/**
 * 旅行予算・見積の金額を、日本円の表示書式に統一する UI 専用 Formatter。
 *
 * 金額の意味、通貨選択、通貨換算、入力検証を所有しない。
 * 固定 Locale / Currency の読み取り専用設定なので、SSR / Client 間で
 * request・reactive state を共有せず、Module Scope で安全に再利用する。
 */
export const JpyCurrencyFormatter = new Intl.NumberFormat('ja-JP', {
  style:    'currency',
  currency: 'JPY',
})
