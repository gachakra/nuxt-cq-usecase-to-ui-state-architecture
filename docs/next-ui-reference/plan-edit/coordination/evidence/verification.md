# 初版検証記録

## 実施済み

固定 Source の Edit Page、Form、Validation、Error Definitions、Loading、既存 Picker / Button / CSS と、固定引渡し先の Create / Detail 実装を読取照合。基本情報限定の2静的 HTML（取得成功、初回取得失敗）と同一 CSS、合成 Fixture、状態表を作成。実装済み共通 UI の単独見本は追加していない。HTML は script・実 form submission・外部遷移を持たない。元 Application の変更なし。

## 未検証

この作業環境の固定 Source GitHub Clone は DNS 解決失敗、指定 Node version を満たさず、実 Nuxt / 実 Browser 検証は未実施。既知の Browser 管理制限を迂回しない。取得・保存・Navigation・Focus・IME・SSR / SPA・実寸・撮影は独立環境で確認する。画像を生成・公開していない。初版候補の Handoff 受入は保留。

## 独立 Review

既存 review-checklist.md と Guidelines に従う。表示例と実操作を区別し、合成 Plan で初回取得 / Retry、編集値保持、日付確定・説明解除・Highlight 追加削除、Save の有効条件・二重送信抑止、失敗→再送→成功→Detail、保存後 Navigation、取得と保存の Coverage / Focus / Keyboard / Scroll を確認。Place / Visit は元画面で通常の状態を保ち、抽出範囲との差分を報告する。320/390/1440幅と必要な短高、長文・Font 条件を確認。既存共通 Part の単独再検証は不要。初版の静的照合を実測扱いしない。撮影は必要な差分のみ、個別承認までローカル保管。固定 HEAD に plain COMMENT Review で受入判定を記録する。
