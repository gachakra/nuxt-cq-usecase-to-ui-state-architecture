import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'

/**
 * Repository が保存する旅行プランの編集可能な基本情報。
 *
 * identity / status を変更せず、必須の基本情報をまとめて適用する。description だけは
 * 対象外（absence）/ 値なし（present + undefined）/ 具体値を区別する。
 * Application の生の title と異なり、title は Domain invariant を満たす。
 */
export interface TravelPlanBasicInformation {

  readonly description?: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly startDate: string

  readonly title: TravelPlanTitle
}
