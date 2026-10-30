/**
 * Prototype の固定 Seed URL を Client / Server で参照する immutable なデモ用 metadata。
 * 発行済み ID の文字列だけを共有し、Domain Brand / Schema / mutable state は共有しない。
 * Runtime の新規作成や process startup で Seed の ID を再生成してはならない。
 */
export const TravelPlanDemoIds = Object.freeze({
    Naoshima: '01a162e1-5b04-708d-b034-8f69ae651789',
    Kyoto:    '01a162e1-5b05-71f7-8d1f-cf8f4a2dc8af',
    Hokkaido: '01a162e1-5b05-71f7-8d1f-d2bcb150a550',
    Kanazawa: '01a162e1-5b05-71f7-8d1f-d7fc7feee20d',
    Okinawa:  '01a162e1-5b05-71f7-8d1f-d9d93c38cdde',
} as const)
