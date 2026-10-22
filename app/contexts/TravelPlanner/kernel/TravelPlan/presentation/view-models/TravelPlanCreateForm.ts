import { TravelPlanBasicInformationValidation } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/validations/TravelPlanBasicInformationValidation'
import type { TravelPlanCreateInput } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/dto/TravelPlanCreateInput'
import { DateTimes } from '~/support/DateTime/DateTimes'
import { Strings } from '~/support/String/Strings'

/**
 * 新規作成画面だけの未保存入力。既存プランの編集用 Form / persisted Draft ではない。
 * ID / status は入力させず、Page instance が破棄されるまで local に所有する。
 */
export interface TravelPlanCreateForm {

  title: string

  destination: string

  startDate: string

  endDate: string

  description: string

  highlights: string[]
}

/**
 * Create Form の生成・Application 入力への変換と content validity を所有する。
 * Command の pending / navigation 等の lifecycle は Page が所有する。
 */
export const TravelPlanCreateForm = {

  /**
   * 独立した blank Form を生成する。SSR request / 別 Page と Collection を共有しない。
   */
  new(): TravelPlanCreateForm {
    return {
      title: '',
      destination: '',
      startDate: '',
      endDate: '',
      description: '',
      highlights: [],
    }
  },

  /**
   * 編集と共通の内容検証を再利用し、操作可否や Server の authoritative check は代替しない。
   */
  isValid(form: TravelPlanCreateForm): boolean {
    return TravelPlanBasicInformationValidation.isValid(form)
  },

  /**
   * 有効な日付が逆順のときだけ、入力確定時に日付を交換する。検証や送信から暗黙実行しない。
   */
  orderDates(form: TravelPlanCreateForm): TravelPlanCreateForm {

    if (!DateTimes.isValidYmd(form.startDate) || !DateTimes.isValidYmd(form.endDate) || form.startDate <= form.endDate) {
      return form
    }
    return { ...form, startDate: form.endDate, endDate: form.startDate }
  },

  /**
   * 未保存入力を Application contract へ写す。空の説明は明示的な値なし、空 highlights は保持する。
   */
  toCreateInput(form: TravelPlanCreateForm): TravelPlanCreateInput {
    return {
      title: form.title,
      destination: form.destination,
      startDate: form.startDate,
      endDate: form.endDate,
      description: Strings.toUndefinedIfEmpty(form.description),
      highlights: [...form.highlights],
    }
  },
} as const
