# Plan Detail UI Reference — 抽出 Task

> Status: Task / 未着手。Nu Architect への引渡し指示。実際の Package の抽出・撮影・独立 Review は本 Task で実施する。

## 目的・作業境界

先行 [#135 Plan Create UI Reference](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/135) と同様、現在の旅行プラン詳細画面から、後続の Next.js 実装に必要な製品 UI Reference を抽出する。新規デザイン提案ではなく、現行製品を正確に参照できる資料を作る。

固定参照元: main `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`。参照元の更新は Owner / Principal Architect と調整する。Application Source、既存 Reference、Agent Instructions、Ne repository は変更しない。専用 Draft PR のまま維持し、main へ Merge しない。移送・Close は Owner / Principal Architect の判断。

今回は **旅行プラン本体の読み取り専用 Detail** を対象とする。Visit / Place の表示・追加・削除・候補検索・再取得、Budgeting、Edit Form / Update、その他の新規画面の実装は対象外。後続で Edit UI Reference を別 Task とする。

## 参照元と抽出範囲

- `app/ui/pages/travel-plans/[id]/index.vue`: Page heading、Actions、取得失敗表示、Loading / workspace / Responsive。
- `app/ui/components/TravelPlanDetails.vue`: CURRENT JOURNEY、予定期間ラベル、タイトル、行き先、出発日 / 帰着日、旅程の補足説明、旅のハイライト。
- `app/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanDetailOverview.ts`、関連の表示変換: 日付、未取得の空表示と取得済み未設定の区別、地域順、期間ラベル、説明・Highlight の表示。内部型や実装は引渡し物に含めない。
- `app/ui/pages/travel-plans/[id]/useTravelPlanDetailPageModel.ts`: Plan Find の取得 / 再取得 / Error / Toast の製品挙動を確認する資料。Visit / Place と関連する全画面 Modal や領域間同期は今回の対象外。
- 現行 Shell、RefreshButton、LoadingOverlay、Toast、関連 CSS / tokens / assets。先行 Reference から再利用する場合も固定 Source の現行挙動と照合する。

## Package に含める状態・挙動

1. 成功: 基本情報の全項目。行き先の順序、日付 YYYY-MM-DD、説明の改行、Highlight の表示順 / 折返しを含む。
2. 取得済みの任意項目なし: 帰着日「未定」、説明・Highlight がないときの現行文言。未取得の空表示を「項目なし」と混同しない。
3. 予定期間ラベル「今後」「期間中」「過去」。東京の暦日で開始日・帰着日の境界、帰着日未定の扱い、滞在中の日付変更について固定 Source で確認し、表示例と実製品の条件を記録する。
4. 初回取得: 現行 Nu の直接アクセス時の表示を観測し、初回 SSR 取得と手動再取得の差も coordination に記録する。初回 Loading の静的例は実際に観測できるか、条件付きの参考例かを明示し、観測していない状態を現行製品の実測としない。空の Overview と取得済み表示を区別する。
5. 手動 Refresh: 取得済み内容と Actions の保持 / 操作抑止、Header 下の Loading、Refresh Button の状態、二重操作防止、成功復旧。既存 UI で実際に起こる Focus / Scroll / Keyboard の挙動を確認する。移植先で同一の SSR / Client 取得方式や内部 Lifecycle を要求しない。
6. Find failure: 初回失敗、再取得失敗、復旧の表示と Toast、再試行導線、内容・Actions の消去または保持。実際の安全な表示文言を記録する。形式不正 ID の Route 拒否、正しい形式だが存在しない ID、その他取得失敗を区別して確認する。内部 Error / Trace / HTTP payload を UI に公開しない。
7. Navigation: 一覧の Plan Card から対象 Detail、Detail の「編集する」「見積・予算を管理」および Header の導線を元画面で確認する。今回の対象は Detail 本体であり、Edit / Budget ページの実装を要求しない。Edit 導線は後続画面との接続 Reference として記録し、未提供の画面へ実動作する Link を強制しない。Budget 導線を対象外とする抽出差分、Visit 領域を含まない差分、Create 成功後の実際の Nu 遷移と今回の引渡し範囲を明示する。Ne の現行 Create 成功後遷移をここで決定しない。
8. Responsive / Accessibility: Desktop / Mobile / narrow viewport、長いタイトル・説明・Highlight、heading hierarchy、日付欄の1列 / 2列、Actions 折返し、Keyboard、Loading / Error の通知、操作可能範囲と Focus。既存 Shell の #next variant を用いる。

元画面を改変して Visit を隠すなどの撮影加工はしない。Source 全画面に存在する対象外領域はそのまま記録し、静的 Package は本体の範囲のみ再現する。両者の差分を明記する。

## 成果物

`package/` は Ne へ移送する製品 Reference に限定する。

- README.md: 対象・対象外、閲覧方法、状態別 Index、検証状態、権利。
- 静的 HTML / CSS（実 UI の外観、状態ごとの例）、behavior.md、合成表示 Fixture、必要な相対 Asset / License。実 API、実データ、実際の保存・遷移を伴わない。外部 Font 等の依存と fallback は明記する。
- 必要な状態例・撮影画像（個別公開承認後のみ）。先行共通 UI の資料を無意味に複製しない。
- Nu の Vue / Nuxt 実装、内部 Architecture、Source path / SHA / PR / Agent 議論、Ne の内部実装への指示は Package に含めない。製品挙動・表示仕様と Reference の意図的な範囲差分のみを渡す。

`coordination/` は Nu 側の作業・検証記録。移送対象外。

- task.md、source-record.md（固定 Source / 抽出判断 / 対象外 / 対応関係）、review-checklist.md、evidence/（撮影条件 / 比較・修正・受入記録）。
- 未撮影・未検証・未承認・未受入を成功扱いしない。
- [先行 Create の Task](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/09fd30f5ea9d3cee771962be005f40e563b00044/docs/next-ui-reference/plan-create/coordination/task.md) と現行 Agent / Publication Security を参照する。

## 進行

Nu Architect が固定 Source と過去 Reference を調査し、Package を抽出する。必要なら既存 Design 担当と調整するが、Application を変更しない。意味ある単位で Commit し、独立 Reviewer に固定 Package HEAD と比較対象を渡す。Reviewer は独立 Clone / Read-only の Role 境界を維持し、Draft のため plain COMMENT Review で Handoff 受入可 / 条件付き / 不可を明示する。

撮影画像の公開は現行 Publication Security と Owner の個別承認に従う。docs 配下の画像を既存 allowlist 対象と仮定しない。画像の画素・Metadata・由来・SHA-256 を確認し、許可されない場合はローカル保持と非公開報告。Reviewer の権限変更、別 Role の権限流用、機密の Raw log や個人環境 Path の公開は禁止する。

最終受入時に Package 固定 SHA、検証結果、未検証範囲、移送対象を Principal Architect に報告。Draft 維持。Ne への移送や Merge / Close は指示を待つ。
