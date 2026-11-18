/**
 * TravelPlanner で扱う通貨。換算や暗黙の異通貨演算は提供しない。
 */
export const CurrencyCode = { JPY: 'JPY' } as const
export type CurrencyCode = typeof CurrencyCode[keyof typeof CurrencyCode]
