import { DateTimes } from '~/support/DateTime/DateTimes'

/**
 * Form の共通 validity 判定に必要な入力だけを表す。Form の identity / lifecycle は所有しない。
 */
interface BasicInformationFields {

  readonly title: string
  readonly destination: string
  readonly startDate: string
  readonly endDate: string
  readonly highlights: readonly string[]
}

/**
 * TravelPlan 作成・編集で共有する複数項目の Presentation-level validity policy。
 *
 * Form companion の公開 API から委譲される pure / non-mutating な判定を所有する。
 * Server の authoritative validation や HTTP schema は参照せず、実行 lifecycle や
 * 保存許可も判断しない。Form への依存は型だけとし、companion を呼び戻さない。
 */
export const TravelPlanBasicInformationValidation = {

  /**
   * title は trim 後の長さ 1〜80、destination / highlights の各要素は長さ 1 以上。
   * 日付は実在性と開始日 <= 終了日を検証する。同日・空の highlights は許可する。
   * description は空文字・whitespace を含め許可し、title を含む入力値は書き換えない。
   */
  isValid(form: BasicInformationFields): boolean {

    const titleLength = form.title.trim().length

    return titleLength >= 1
      && titleLength <= 80
      && form.destination.length >= 1
      && DateTimes.isValidYmd(form.startDate)
      && DateTimes.isValidYmd(form.endDate)
      && form.startDate <= form.endDate
      && form.highlights.every(highlight => highlight.length >= 1)
  },
} as const
