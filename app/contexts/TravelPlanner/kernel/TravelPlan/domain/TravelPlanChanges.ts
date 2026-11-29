import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'

/**
 * ID を除く TravelPlan の変更候補 field と値型を表す Domain vocabulary。
 * 成立済み Plan 自体の必須項目を optional にする型ではなく、変更対象の範囲を独立して示す。
 * 具体的な適用 operation、変更権限、実行時検証、省略 / undefined の適用方法は定義しない。
 * Repository の全 Content 更新や title-only HTTP PATCH は、それぞれ専用の契約を使う。
 */
export type TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>
