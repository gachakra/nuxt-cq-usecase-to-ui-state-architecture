/**
 * Analytics内部の記録種別。公開UIは直接利用せず目的別Tracking操作を呼ぶ。
 * 操作の観測は遷移完了やServerでの保存確定を意味しない。
 * このSliceではID・フォーム内容は記録しない。
 */
export const TrackingEvent = {
    PlanCreateRequested:         'planCreateRequested',
    PlanCreateSucceeded:         'planCreateSucceeded',
    PlanCreateVisitAdded:        'planCreateVisitAdded',
    HeaderHomeClicked:           'headerHomeClicked',
    HeaderTravelPlanListClicked: 'headerTravelPlanListClicked',
    HeaderPlaceListClicked:      'headerPlaceListClicked',
    PlaceListDataObserved:       'placeListDataObserved',
} as const

export type TrackingEvent =
    typeof TrackingEvent[keyof typeof TrackingEvent]
