/**
 * TravelPlan の通常利用と保管を区別する値の定義。
 * 実際の保管状態の判定や遷移操作は、保管データが導入される段階で定義する。
 */
export const TravelPlanArchiveStatus = {
  /**
   * 通常利用の側にあるプラン。予定期間が過去でも保管されていなければ、この区分に当たる。
   * データが未実装のプランへ暗黙に割り当てる初期値ではない。
   */
  Unarchived: 'unarchived',

  /**
   * データを残したまま通常利用から外すために保管されたプラン。
   * 削除や旅行の終了とは異なり、通常利用へ復元する余地がある。
   */
  Archived: 'archived',
} as const

/**
 * 予定期間の分類から独立した、TravelPlan の保管区分。
 */
export type TravelPlanArchiveStatus = typeof TravelPlanArchiveStatus[keyof typeof TravelPlanArchiveStatus]
