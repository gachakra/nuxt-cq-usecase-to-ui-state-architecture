import type { TravelPlanEditForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanEditForm'

/**
 * TravelPlan 編集の複数項目にまたがる Presentation-level validity policy。
 *
 * Form companion の公開 API から委譲される pure / non-mutating な判定を所有する。
 * Server の authoritative validation や HTTP schema は参照せず、実行 lifecycle や
 * 保存許可も判断しない。Form への依存は型だけとし、companion を呼び戻さない。
 */
export const TravelPlanEditFormValidation = {

  /**
   * title は trim 後の長さ 1〜80、destination / highlights の各要素は長さ 1 以上。
   * 日付は実在性と開始日 <= 終了日を検証する。同日・空の highlights は許可する。
   * description は空文字・whitespace を含め許可し、title を含む入力値は書き換えない。
   */
  isValid(form: TravelPlanEditForm): boolean {

    const titleLength = form.title.trim().length

    return titleLength >= 1
      && titleLength <= 80
      && form.destination.length >= 1
      && TravelPlanEditFormValidation.isValidDate(form.startDate)
      && TravelPlanEditFormValidation.isValidDate(form.endDate)
      && form.startDate <= form.endDate
      && form.highlights.every(highlight => highlight.length >= 1)
  },

  /**
   * date input の固定幅 YYYY-MM-DD（年は 0001〜9999）として実在する日付かを判定する。
   *
   * Form 全体の validity と独立し、日付の順序調整も同じ単体 policy を利用する。
   * Gregorian calendar の月日・閏年を数値で判定し、Date の繰り上がり、0〜99 年の補正、
   * timezone に依存しない。空欄・形式だけ合う不正日付は false とする。
   */
  isValidDate(value: string): boolean {

    if (value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false
    }

    const year = Number(value.slice(0, 4))
    const month = Number(value.slice(5, 7))
    const day = Number(value.slice(8, 10))
    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
    const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    const lastDay = daysInMonth[month - 1] ?? 0

    return year >= 1 && day >= 1 && day <= lastDay
  },
} as const
