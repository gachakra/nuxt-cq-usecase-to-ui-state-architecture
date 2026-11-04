/**
 * UI の named route 語彙。Routing / Navigation は app/ui/ が所有する。
 *
 * Nuxt の definePageMeta({ name }) は build-time static extraction のため
 * Page 内で literal を維持し、Navigation 側だけ本定数を使う。
 * Page 側との一致を RouteName test で検証する。
 *
 * QueryExecution key は cache / Execution identity であり RouteName と統合しない。
 */
export const RouteName = {
    Home:             'index',
    PlaceList:        'place-list',
    TravelPlanList:   'travel-plan-list',
    TravelPlanCreate: 'travel-plan-create',
    TravelPlanDetail: 'travel-plan-detail',
    TravelPlanEdit:   'travel-plan-edit',
    TravelPlanBudget: 'travel-plan-budget',
} as const

export type RouteName = typeof RouteName[keyof typeof RouteName]
