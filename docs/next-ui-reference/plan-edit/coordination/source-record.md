# Plan Edit — 固定参照・抽出判断

- Source Nu: `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`
- 引渡し先の既存 UI 照合: Ne #36 統合 `1384bb647f11638ad5791d4893a741f50814002c`
- 先行参照: #135 Create / #137 Detail、#105 Guidelines。
- Nu の固定 `app/ui/pages/travel-plans/[id]/edit.vue`、TravelPlanContentForm、TravelPlanContentFormValidation、TravelPlanUpdateUseCaseError / Definitions、LoadingLabel / useLoadingLabel、DestinationRegionPicker / RegionSearch / RegionChip、Button / RemoveItemButton、main.css を読取。Ne の固定 PlanCreate / PlanDetail と既存 Widget、Loading / Toast の使用を照合。名称だけで同一契約と判断せず、Create 独自の初期タイトル・遷移 recovery は Edit の現行要件に転記しない。

| 製品 Reference | 抽出元・判断 |
| --- | --- |
| 見出し、上部・下部 cancel、Inline、編集値と Actions | edit.vue |
| 初期化一度のみ、操作可否、Retry Focus、Navigation 待ち | edit.vue の data synchronization / actions |
| 日付交換、空欄、保存可否 | TravelPlanContentForm / Validation |
| 安全な保存失敗文言 | TravelPlanUpdateUseCaseError / Definitions |
| 共通 Picker / Highlight / Loading / Toast | 既存 Create / Detail の製品仕様を再利用。Edit 固有の文言・条件・配置だけ追加 |
| HTML/CSS | edit.vue の scoped CSS と main.css の必要な表示規則、既存 Widget の簡易表示。Shell は省略、削除記号は文字による文脈表示 |

元製品は Plan Find と Place List の独立 Query、Place 成功と全 Visit の存在確認・重複禁止を canSave に含む。Place Pending は本文抑止、Place Error は入力を保持し基本情報編集可・保存不可。元 Update は Visit を含む PUT。基本情報限定の引渡しではこれらを除外し、元 Application の変更・画面加工は行わない。空 description / endDate は明示的な値なしとして全項目保存される。HTTP 成功後の decode / schema failure は未保存を保証しない。再送が安全と無条件に断定しない。Mapper / HTTP trace 改善や Query cancellation は別 PR。

成功後 Navigation は navigateTo の完了まで操作抑止。finally で待機フラグを解除し、Command success なら編集・保存不可。専用 recovery UI / timeout はない。実 navigation failure の発生条件・Focus は実測未了。Ne 既存 Create の回復契約は別製品判断とし、内部実装を移送しない。

Package は製品仕様のみ。個別の Toast / Spinner / Shell の HTML、CSS、画像一式は作らない。元画面の Place / Visit を消して撮影しない。独立 Review は実際の全画面で元の条件を確認し、抽出差分と共通 Part の単体問題を分ける。
