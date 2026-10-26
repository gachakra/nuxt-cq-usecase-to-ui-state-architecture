import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'

/**
 * Find UseCase の公開結果名。Domain projection と同一の型を指す薄い alias。
 * 独立した wrapper / runtime conversion を作らず、Repository は Domain 型だけを参照する。
 */
export type TravelPlanFindOutput = TravelPlanWithPlaces
