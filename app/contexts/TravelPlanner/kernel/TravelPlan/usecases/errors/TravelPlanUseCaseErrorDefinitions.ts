const errorCode = {
    Conflict:           'CONFLICT',
    InvalidData:        'INVALID_TRAVEL_PLAN_DATA',
    InvalidInformation: 'INVALID_TRAVEL_PLAN_INFORMATION',
    InvalidTitle:       'INVALID_TITLE',
    NotFound:           'TRAVEL_PLAN_NOT_FOUND',
    PlaceNotFound:      'TRAVEL_PLAN_PLACE_NOT_FOUND',
    Unavailable:        'TRAVEL_PLAN_UNAVAILABLE',
    Unexpected:         'UNEXPECTED',
} as const

/**
 * Create / Update / Rename / Find / List が参照する Error の code / 文言定義。
 *
 * code / userMessage は browser-safe な固定値。message は内部診断用であり、UI 表示には使わない。
 * 同じ意味の定義を共有し、作成・保存・名前変更・詳細取得・一覧取得の failure 文言は区別する。
 * 原因の分類は各 Concrete UseCaseError.from()、cause / traceId は各 Error instance が所有する。
 * この定義自体は Error の生成・変換・通知を行わない。
 */
export const TravelPlanUseCaseErrorDefinitions = {
    InvalidData:           {
        code:        errorCode.InvalidData,
        message:     'The travel plan data could not be read safely.',
        userMessage: '旅行プランのデータを正しく読み込めませんでした。',
    },
    InvalidTitle:          {
        code:        errorCode.InvalidTitle,
        message:     'The requested travel plan title is invalid.',
        userMessage: 'プラン名は1〜80文字で入力してください。',
    },
    InvalidInformation:    {
        code:        errorCode.InvalidInformation,
        message:     'The requested travel plan information is invalid.',
        userMessage: '基本情報と訪問予定の入力内容を確認してください。',
    },
    DuplicateVisitInput:   {
        code:        errorCode.InvalidInformation,
        message:     'Duplicate places are not allowed in the current visit model.',
        userMessage: '訪問予定に同じ場所を複数指定できません。',
    },
    PlaceNotFound:         {
        code:        errorCode.PlaceNotFound,
        message:     'A selected place was not found.',
        userMessage: '選択された場所が見つかりません。場所の一覧を読み直してください。',
    },
    IncompleteInformation: {
        code:        errorCode.InvalidInformation,
        message:     'The requested travel plan input is incomplete.',
        userMessage: '旅行プランの入力内容を確認してください。',
    },
    NotFound:              {
        code:        errorCode.NotFound,
        message:     'The requested travel plan does not exist.',
        userMessage: '対象の旅行プランが見つかりません。',
    },
    Conflict:              {
        code:        errorCode.Conflict,
        message:     'The travel plan was changed by another operation.',
        userMessage: '他の操作によってプランが更新されています。最新の状態を読み直してください。',
    },
    CreateUnavailable:     {
        code:        errorCode.Unavailable,
        message:     'The travel plan service is unavailable.',
        userMessage: '現在、旅行プランを作成できません。少し時間をおいてお試しください。',
    },
    SaveUnavailable:       {
        code:        errorCode.Unavailable,
        message:     'The travel plan service is unavailable.',
        userMessage: '現在、プランを保存できません。少し時間をおいてお試しください。',
    },
    FindUnavailable:       {
        code:        errorCode.Unavailable,
        message:     'The travel plan service is unavailable.',
        userMessage: '現在、旅行プランを読み込めません。少し時間をおいてお試しください。',
    },
    ListUnavailable:       {
        code:        errorCode.Unavailable,
        message:     'The travel plan service is unavailable.',
        userMessage: '現在、一覧を読み込めません。少し時間をおいてお試しください。',
    },
    CreateUnexpected:      {
        code:        errorCode.Unexpected,
        message:     'Unexpected failure while creating a travel plan.',
        userMessage: '旅行プランの作成に失敗しました。',
    },
    UpdateUnexpected:      {
        code:        errorCode.Unexpected,
        message:     'Unexpected failure while updating a travel plan.',
        userMessage: '旅行プランの保存に失敗しました。',
    },
    RenameUnexpected:      {
        code:        errorCode.Unexpected,
        message:     'Unexpected failure while renaming a travel plan.',
        userMessage: 'プラン名の保存に失敗しました。',
    },
    FindUnexpected:        {
        code:        errorCode.Unexpected,
        message:     'Unexpected failure while getting a travel plan.',
        userMessage: '旅行プランの読み込みに失敗しました。',
    },
    ListUnexpected:        {
        code:        errorCode.Unexpected,
        message:     'Unexpected failure while listing travel plans.',
        userMessage: '旅行プランの一覧取得に失敗しました。',
    },
} as const
