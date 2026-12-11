# 初版検証記録

## 実施済み

固定 Source と #135 の GitHub 上のテキストを読み、Detail の表示文言、日付境界、状態条件、CSS、Focus/Loading/Toast の実装と既存 test assertion を照合。合成 Fixture と静的 HTML を作成。元の Application を変更していない。既存テストは読取のみ。

## Blocker / 未実施

この作業環境の GitHub Clone は DNS 解決エラーで失敗し、固定 Source の lockfile install / app 起動に至っていない。元の実 Browser 比較、SSR の実観測、HTTP fault injection、操作・フォーカス・スクロール・日付切替の実測、撮影、画像 Hash、独立 Reviewer の実行・Review 投稿は未実施。別担当の実行証拠を捏造しない。スクリーンショットを公開していない。初版候補の受入は保留。

## 独立検証で確認すること

review-checklist.md を正本とする。固定 Source / 対象 Package HEAD を取得し、合成 Plan を使用（成功する Place 取得、実 Visit を画面から隠さない）。直接アクセスの初回 SSR HTML と hydration、一覧からの遷移、手動 refresh と retry の pending / error / success、valid missing ID と invalid Route、500/503/不正 response 等の違いを観察。遅延時の edit Link DOM/幅・更新 button busy・Tab・Focus の退避/復帰/領域外移動尊重、Header/Toast/scroll、既存 Toast の残存、再試行での新値を検証。東京日付境界と復帰、320/390/1440幅、必要な短高、Reduced Motion、長文、file:// / HTTP の inline SVG、Font 条件を確認。全画面元画面と本体限定 Package の差分を記録し、無許可画像・raw log を公開しない。Draft plain COMMENT Review に受入可 / 条件付き / 不可と未検証を明記。
