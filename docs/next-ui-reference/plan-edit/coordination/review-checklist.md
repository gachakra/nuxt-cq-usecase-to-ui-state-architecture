# Plan Edit — 独立 Reviewer checklist

- 固定 Source `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`、PR HEAD / base、Package tree を記録。独立 Clone / Read-only、現行 Agent / Publication Security を遵守。
- 元画面の初回取得 / SSR / SPA / Retry / Recovery、空 Form と初期値、基本情報の全項目、任意項目、日付調整、説明解除、Highlight 順序・追加削除、Validation、Keyboard / IME / Focus を比較する。
- 未保存入力を取得・失敗・再試行で失わない条件、保存可否、重複保存防止、取得と保存 Loading の coverage、成功・失敗通知、保存後 Detail 遷移と離脱を確認。未実装の Dirty confirmation / Navigation recovery を事実扱いしない。
- Visit / Place の元画面での実挙動と基本情報のみの Package の除外差分を確認。元画面を加工しない。Ne 未実装機能を要求しない。
- 共通 Part の一律再抽出・画素比較・単体再検証は不要。新規画面での統合、Desktop / Mobile / 320px / 短高 / Reduced Motion、長文、操作抑止、Accessibility を確認。再利用する証拠は条件 / revision / 影響範囲の一致を明示。
- Package 単独閲覧、相対 Asset / License、合成 Fixture、静的例と実挙動の区別、内部実装情報・Agent 議論・未承認画像の非混入を確認。
- 実 Browser 撮影は必要な差分のみ。Browser / OS / viewport / DPR / font / locale / timezone / motion / SHA / capture time / PNG hash を記録し、画像は個別公開承認までローカル保持。未検証を検証済みとしない。
- P3 を含む残存指摘、固定 Package SHA と Handoff 受入可 / 条件付き / 不可を plain COMMENT Review に報告。Merge なし。
