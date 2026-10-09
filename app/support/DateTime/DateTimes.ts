import { YmdFormat } from '~/support/DateTime/YmdFormat'

const ymdPatterns: Readonly<Record<YmdFormat, RegExp>> = {
  [YmdFormat.Hyphen]: /^(\d{4})-(\d{2})-(\d{2})$/,
  [YmdFormat.Slash]: /^(\d{4})\/(\d{2})\/(\d{2})$/,
  [YmdFormat.Compact]: /^(\d{4})(\d{2})(\d{2})$/,
}

/**
 * 日付・時刻の検査を行う domain-agnostic utility。
 * Domain / Form / transport の規則や、入力値の書き換えは所有しない。
 */
export const DateTimes = {

  /**
   * 指定形式（年は 0001〜9999）の Gregorian calendar の年月日として実在するか。
   *
   * format の default は YYYY-MM-DD。YYYY/MM/DD・YYYYMMDD も明示指定できる。
   * 年 4 桁・月日各 2 桁と区切りを厳密に検査し、trim は行わない。
   * 月日・閏年を数値で判定し、Date の繰り上がり、0〜99 年の補正、timezone に依存しない。
   * 空欄・不正日付・未対応形式は false とする。時刻・timezone を含む文字列は受け付けず、
   * 日付間の順序・業務上の妥当性は判断しない。
   */
  isValidYmd(value: string, format: YmdFormat = YmdFormat.Hyphen): boolean {

    const pattern = Object.hasOwn(ymdPatterns, format) ? ymdPatterns[format] : undefined
    const matched = pattern?.exec(value)

    // $ は末尾の改行直前にも一致するため、部分一致ではなく入力全体の一致を要求する。
    if (!matched || matched[0] !== value) {
      return false
    }

    const year = Number(matched[1])
    const month = Number(matched[2])
    const day = Number(matched[3])
    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
    const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    const lastDay = daysInMonth[month - 1] ?? 0

    return year >= 1 && day >= 1 && day <= lastDay
  },
} as const
