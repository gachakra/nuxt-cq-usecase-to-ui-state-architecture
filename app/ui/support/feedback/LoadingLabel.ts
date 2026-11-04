/**
 * Application UI 共通の Loading feedback vocabulary。
 * Domain / UseCase の契約や Execution の lifecycle は所有しない。
 * 複数 Operation が Pending の場合の表示優先順位は Page / PageModel が決める。
 */
export const LoadingLabel = {
    Default: '処理しています…',

    TravelPlanFetch:  '旅行プランを読み込んでいます…',
    TravelPlanSave:   '旅行プランを保存しています…',
    TravelPlanRename: 'プラン名を保存しています…',

    TravelPlanVisitAdd:    '訪問予定を追加しています…',
    TravelPlanVisitRemove: '訪問予定を削除しています…',

    PlaceFetch: '場所を読み込んでいます…',
} as const

export type LoadingLabel =
    typeof LoadingLabel[keyof typeof LoadingLabel]
