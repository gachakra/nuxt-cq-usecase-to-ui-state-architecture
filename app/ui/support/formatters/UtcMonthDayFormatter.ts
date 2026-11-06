/**
 * UTC の年月日を日本語の月日として表示する、アプリ共通の書式設定。
 * YYYY-MM-DD を UTC 00:00 の Date に変換したとき、元の暦日をずらさず表示するための UTC 指定。
 * 旅行自体のタイムゾーンを UTC と定めるものではない。
 * locale / 表示項目の選択は UI policy として所有し、汎用 DateTimes の変換・計算から分ける。
 * 固定設定の Intl formatter だけを共有し、request / user ごとの入力や reactive state は保持しない。
 */
export const UtcMonthDayFormatter = new Intl.DateTimeFormat('ja-JP', {
    day:      'numeric',
    month:    'short',
    timeZone: 'UTC',
})
