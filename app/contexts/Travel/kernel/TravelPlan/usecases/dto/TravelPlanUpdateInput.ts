/**
 * 「旅行プランの編集可能な基本情報を保存する」Application Operation の入力。
 *
 * title / destination / 日程 / highlights は今回保存する基本情報として必須。
 * description は absence なら更新対象外、present + undefined なら値なしを適用する。
 * exactOptionalPropertyTypes の有無に依存せず両方を許可するため undefined を明示する。
 * Domain Entity / HTTP DTO の流用ではなく、id は execute の対象指定で別に受け取る。
 */
export interface TravelPlanUpdateInput {

  readonly description?: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly startDate: string

  readonly title: string
}
