# Plan Edit UI Reference — 抽出 Task

> Status: Task / 未着手。先行 #135 / #137 と同じ正式 Handoff 方式。#105 で統合した [UI Reference Handoff Guidelines](../../../ui-reference/handoff-guidelines.md) を適用。

## 対象と固定参照

Nu source: `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`。引渡し先の実装済み製品 UI は Ne #36 統合時点（1384bb647f11638ad5791d4893a741f50814002c）を確認する。Nu の HTTP / Cancellation Task (#138 / #139) と独立。参照元を更新する場合は Principal Architect と調整する。

旅行プラン本体の **基本情報 Edit / Update**。既存 Create と Detail の共通 Part を活用し、画面固有の差分に集中する。Visit / Place の編集・取得・保存条件、Budgeting は後続対象であり、今回の製品 Reference では基本情報編集の範囲に分離する。元画面の実際の Place 取得と保存条件との差分を明記する。元 Application を改変して対象外の領域を消さない。元実装の変更、Ne の内部設計・実装への指示は対象外。

参照: app/ui/pages/travel-plans/[id]/edit.vue、TravelPlanContentForm、関連 Presenter / Form validation、Update usecase と error の表示契約、既存 DestinationRegionPicker・LoadingOverlay・Toast 等の製品挙動。Source path と内部実装の説明は coordination に限定。

## 抽出事項

- 一覧 → Detail → Edit（同じ ID）、直接アクセス、形式不正 ID と存在しない対象の区別。上部・下部「編集をやめる」から Detail へ戻る。現行の未保存入力の破棄確認の有無を確認し、未採用 Dirty / Baseline 機構を必須にしない。
- 初回取得前の blank Form、取得成功時の初期値反映、失敗時の安全な Inline Error / Toast / Retry、成功復旧と編集可能化。初回 SSR と SPA の実観測を区別し、初回 Loading の静的例を実測扱いしない。
- プラン名、複数行き先、出発日・任意帰着日、補足説明、Highlight。既存値と編集値、日付逆順時の調整、未設定の意味、補足説明を空欄で保存したときの解除、Highlight の順序・追加削除・Keyboard Focus、Validation と保存可否。既存 Create の初期タイトル生成等を Edit に持ち込まない。
- 初回取得 / Retry の結果による Form 初期化、未保存入力の保持、手動再取得による上書きを避ける現行挙動。Nu の watcher / ref / 内部 lifecycle は Package に含めず製品契約として記録する。
- Save の有効条件、操作抑止（取得と保存の coverage の差）、多重操作防止、保存失敗時の入力保持・再送、成功「保存しました。」・対象 Detail への遷移、保存後 Navigation の完了待ち。実際の failure / navigation recovery の有無を確認し、未実装の保証を要求しない。HTTP 成功後の decode/schema failure が未保存を保証しないことは内部 coordination に区別して記録。
- 元の Visit / Place が独立 Query であり canSave の条件にも関わることを確認。基本情報のみの抽出でこの依存を除外すること、元の Update は Visit を含むことを明記。Ne に未実装 Visit の追加を要求しない。
- Desktop / Mobile / 320px / 短高、長文、空欄、Form layout、Keyboard / IME / Focus、Error / Loading、操作抑止。共通 Part 自体の再抽出・再撮影は不要。画面固有の配置・文言・有効条件・統合挙動は伝達と検証を省略しない。

## 成果物

package/ は製品仕様の README / behavior.md、必要最小限の HTML/CSS / 合成表示 Fixture / 相対 Asset / License。テキストで十分な状態は専用 HTML や画像を増やさない。既存 Create / Detail の参照や共通 Part の簡易表示は可。内部 Architecture、Source SHA/PR、Agent 議論、元コード、未承認画像は移送しない。

coordination/ は固定 Source / 比較対象、抽出差分、review-checklist、evidence、実測条件と未検証範囲、Handoff 受入記録。既存 Evidence の再利用範囲を明記する。現行 Agent / Publication Security に従い、撮影画像は個別公開承認後のみ公開、承認されなければローカル保管。合成 Fixture を使用し機密ログや個人環境 path を公開しない。

独立 Reviewer は実 Browser で Edit 固有の新規操作・状態・統合挙動を比較し、固定 HEAD と Package tree、残存指摘、受入判定を報告する。Draft plain COMMENT Review。Merge / 移送 / Close は Owner / Principal Architect 判断まで行わない。
