import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'

/**
 * ID を除く TravelPlan の変更候補 field と値型を表す Domain vocabulary。
 * 成立済み Plan 自体の必須項目を optional にする型ではなく、変更対象の範囲を独立して示す。
 * 具体的な適用 operation、変更権限、実行時検証、省略 / undefined の適用方法は定義しない。
 * status を含むため、Repository の Content 更新や HTTP PATCH の入力へ直接流用しない。
 */
export type TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>
