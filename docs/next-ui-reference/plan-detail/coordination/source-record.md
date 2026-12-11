# 固定 Source と抽出判断

- Source: `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`（main、Task 指定固定点）
- 作業開始 HEAD: `bfde8868ca077cd4e2e127bad98d8132c0a22154`。PR #137、Draft、base main。Application / Agent / 既存 Reference / 他 Repository 変更なし。
- 先行 #135: `09fd30f5ea9d3cee771962be005f40e563b00044`。共通 Shell CSS・通知外観・第三者 License を文脈用に再利用。個別共通 Part Reference は作らない。

## 対応関係（静的調査）

| Source | 抽出 |
| --- | --- |
| app/ui/pages/travel-plans/[id]/index.vue | heading、Edit/Budget/Refresh、alert、構造、CSS、Route validate と ID 別 instance |
| app/ui/components/TravelPlanDetails.vue | 基本情報 article、h2/h3、日付、説明・Highlight、scoped CSS |
| app/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanDetailOverview.ts | 空 Overview と取得済み任意項目なし、日付文字列 |
| 同 kernel domain/statuses/TravelPlanTemporalStatus.ts、presentation/converters/formatTravelPlanTemporalStatus.ts、formatDestinationRegions.ts | 東京暦日分類、地域保存順 |
| app/ui/support/date/useTodayYmd.ts | SSR/Hydration の初期値、mount・分境界・visibilitychange/pageshow 更新、通信なし |
| app/ui/pages/travel-plans/[id]/useTravelPlanDetailPageModel.ts | initial:'server'、Plan/Place 独立、refresh guard、Plan error Toast。Place は比較時成功固定。Visit command と full-screen modal は対象外 |
| app/framework/cq-execution/query/createQueryExecution.ts、watchQueryExecution.ts | Nuxt AsyncData の初回 SSR 待ち、SPA pending の可能性、error lifecycle による inline、即時 watcher と browser hydration error |
| app/ui/parts/RefreshButton.vue、LoadingOverlay.vue、LoadingIndicator.vue、app/ui/support/feedback/{LoadingLabel,Toast,createToastAdapter}.ts | label、44px、busy、Focus、non-modal、scroll lock、通知寿命 |
| app/ui/assets/styles/main.css、app/ui/layouts/default.vue | 共通 tokens、workspace、Header/Toast の実寸、ナビの location |
| app/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/{TravelPlanFindUseCaseError,TravelPlanUseCaseErrorDefinitions}.ts | safe error category と表示 |
| app/ui/components/TravelPlanListCard.vue、app/ui/pages/travel-plans/new.vue | title Link、Create success Toast + Detail navigation |
| app/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId.ts、server/api/travel-plans/[id].get.ts | lowercase UUID v7 validation、valid ID not found の404、server failure |
| tests/contexts/TravelPlanDetailOverview.test.ts、tests/ui/TravelPlanPages.test.ts、tests/ui/LoadingOverlay.test.ts、tests/ui/useTodayYmd.test.ts | 比較時に参照する既存 assertion。今回はテスト実行ではない |

## 初回・再取得の意味

初回 SSR は lazy にかかわらず Query 完了を待って HTML を返すという実装文書・コード。SPA 遷移時は Pending を描画し得る。初回 loading の見本を直接アクセス時に撮影した事実はない。Error watcher は immediate / sync、SSR では UI Toast を実行せず hydration 時の既存 Error も観測対象。成功後 refresh で data を保持することは Page の Link 条件および既存 UI test（DOM 同一、disabled、非 modal）で支持される。失敗後空表示は既存 UI test で支持。実 Nuxt runtime の data/error/status 更新・Toast タイミングと Focus 復帰は独立 Browser 比較で確認する。

## 意図的抽出差分

- 元の Detail は Visit/Place 領域・Budget Link を含む。元画面は加工しない。Package はこれらを除外し、編集導線だけ形を記録する。実アプリの訪問領域に起因する追加の pending/error、focusPlanRecovery（Visit削除後のFind失敗）、必須同期、Modal を製品契約へ含めない。
- Page/Component の CSS は scoped wrapper を除き、実コードの値を保持。Refresh の mask を同一の Lucide SVG inline 表示へ置換（file:// 対策）。外部 Font 参照維持。先行共通 Shell は #next variant、CSS header height は概算。実寸は実製品側の契約。
- Loading は below-header の文脈だけを抽出し、full-screen/local の例を含めない。既存 Spinner 形状は固定 Source から抽出。Toast は #135 の既存静的 CSS・SVG を文脈に再利用する（現行の実装そのものの CSS ではない）。共通部品の画素比較を改めて要求しない。ただし Detail の Inline Error / Loading / Toast 同時表示と focus 統合は必要。
- 静的ファイルは各状態の HTML を独立出力。fragment による Link の外観と native disabled/inert の状態例のみ。実 navigation / fetch / Timer / Focus 制御の実装なし。
- 固定合成基準日 2026-12-11。取得済み全項目、任意なし、今後/期間中/過去、長文、初回空 pending、refresh、valid not found、initial/refresh failure、retry/recovery、invalid data の13例。形式不正 ID は Detail の表示例ではないため挙動のみ記載。
- 長い unbroken token の description/highlight の overflow は Source に専用対策なし。静的候補では元の CSS を変えず、実測して必要なら別設計判断とする。

## 受入

初版の source-static 照合のみ。実ブラウザ比較、画像、独立 Reviewer の判定は未取得。Package を正式受入済みとしない。詳細は evidence/verification.md。
