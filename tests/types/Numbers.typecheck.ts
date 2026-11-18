import { Numbers } from '~/support/Number/Numbers'

declare const value: number | false | undefined

if (Numbers.isFinite(value)) {
  // true 側では number として計算できる。
  Math.max(15_000, value)
}
else {
  // 非有限値も number なので、false 側で number を除外してはいけない。
  // @ts-expect-error false / undefined だけには絞り込まれない。
  const absent: false | undefined = value
  void absent
}

declare const unknownValue: unknown
if (Numbers.isFinite(unknownValue)) {
  Math.max(15_000, unknownValue)
}
