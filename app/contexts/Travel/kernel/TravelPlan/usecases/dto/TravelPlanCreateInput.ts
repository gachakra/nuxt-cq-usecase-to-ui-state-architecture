/**
 * 新規プラン作成の Application 入力。ID / status は Server 所有であり含めない。
 * 必須の基本情報と、初期 description の absence / 値なし / 具体値を表す。
 * Edit の更新対象 presence とは異なる operation なので、UpdateInput の alias にしない。
 */
export interface TravelPlanCreateInput {

  readonly title: string

  readonly destination: string

  readonly startDate: string

  readonly endDate: string

  readonly description?: string | undefined

  readonly highlights: readonly string[]
}
