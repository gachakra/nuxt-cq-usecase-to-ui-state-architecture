/**
 * 共通Headerメニューでクリックを計測する行き先。
 * URLやRouteNameに依存せず、ブランドロゴやページ固有のリンクは対象に含めない。
 */
export const HeaderNavigationDestination = {
    Home:           'home',
    TravelPlanList: 'travelPlanList',
    PlaceList:      'placeList',
} as const

export type HeaderNavigationDestination =
    typeof HeaderNavigationDestination[keyof typeof HeaderNavigationDestination]
