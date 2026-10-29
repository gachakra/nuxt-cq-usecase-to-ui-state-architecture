import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { TravelPlanVisit } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'

/**
 * 登録済み Visit に、その参照先 Place の取得時点の値を必須で伴う Domain 表現。
 * Place Kernel の公開 Domain のみを参照し、取得方法・Transport・候補一覧は所有しない。
 */
export type TravelPlanVisitWithPlace = TravelPlanVisit & {
    readonly place: Place
}
