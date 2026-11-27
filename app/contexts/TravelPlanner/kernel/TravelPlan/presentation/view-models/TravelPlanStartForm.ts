import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'

/**
 * Home で新しい旅行プランの作成を開始するための未確定入力。
 *
 * Create の初期条件を表し、保存済み TravelPlan や Create / Edit の編集 Form とは区別する。
 * Reactive State の保持機構、URL への変換、画面遷移を知らない。
 */
export interface TravelPlanStartForm {

  destinationRegionIds: RegionId[]
}

/**
 * 作成開始時の入力を生成する。生成ごとに独立した選択配列を持つ。
 */
export const TravelPlanStartForm = {

  /**
   * 地域が未選択の初期入力を生成する。
   */
  new(): TravelPlanStartForm {
    return { destinationRegionIds: [] }
  },
}
