import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanUpdateInput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanUpdateInput'
import { Strings } from '~/support/String/Strings'

/**
 * 基本情報編集画面の local な未保存入力。Transport DTO / persisted Draft ではない。
 * description は source の absence / undefined にかかわらず入力欄として構築する。
 */
export interface TravelPlanEditForm {

  description: string

  destination: string

  endDate: string

  highlights: string[]

  startDate: string

  title: string
}

/**
 * 基本情報編集 Form の blank 生成と、標準的かつ一意な pure conversion を所有する。
 */
export const TravelPlanEditForm = {
  /**
   * 取得前から入力 UI を表示できる blank Form を生成する。
   * Form の存在は編集元 data の取得成功を意味しない。Collection は呼び出しごとに生成し、
   * 別の編集画面や SSR request と未保存入力を共有しない。
   */
  new(): TravelPlanEditForm {
    return {
      description: '',
      destination: '',
      endDate: '',
      highlights: [],
      startDate: '',
      title: '',
    }
  },

  /**
   * Query の Domain value を独立した編集用入力へ写す。Collection の参照を共有しない。
   */
  fromTravelPlan(plan: TravelPlan): TravelPlanEditForm {
    return {
      description: plan.description ?? '',
      destination: plan.destination,
      endDate: plan.endDate,
      highlights: [...plan.highlights],
      startDate: plan.startDate,
      title: plan.title,
    }
  },

  /**
   * 画面の保存は全編集項目を対象にする。description の空入力だけは内部の値なしに写す。
   * 空入力を対象外とはせず、own property を必ず作る。whitespace は一律 trim しない。
   */
  toUpdateInput(form: TravelPlanEditForm): TravelPlanUpdateInput {
    return {
      description: Strings.toUndefinedIfEmpty(form.description),
      destination: form.destination,
      endDate: form.endDate,
      highlights: [...form.highlights],
      startDate: form.startDate,
      title: form.title,
    }
  },
} as const
