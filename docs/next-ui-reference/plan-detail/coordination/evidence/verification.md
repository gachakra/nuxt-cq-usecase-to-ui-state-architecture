# 初版検証記録

## 実施済み

固定 Source と #135 の GitHub 上のテキストを読み、Detail の表示文言、日付境界、状態条件、CSS、Focus/Loading/Toast の実装と既存 test assertion を照合。合成 Fixture と静的 HTML を作成。元の Application を変更していない。既存テストは読取のみ。

初版 Commit `6fdd16cc0ef33059937c8e669c14d2263d41fc62` から全13 HTML と合成 Fixture を再取得し、h1/h2/h3 の数、相対 CSS 参照、取得済み/未取得の Edit 導線、pending/inert/aria-busy、Inline Error、Toast の有無と文言、内部情報・script・form・外部遷移の不混入、行末空白を静的に照合した。7件の暦日境界も固定 Source と同じ比較式で照合。指摘なし（これは独立 Review や Browser Test ではない）。3種類の HTML（long-content / refreshing / retrying）と3 CSS を隔離環境へ復元し、6 Git blob SHA の一致を確認した。

## Blocker / 未実施

この作業環境の GitHub Clone は DNS 解決エラーで失敗し、固定 Source の lockfile install / app 起動に至っていない。復元済み静的ファイルは Chromium 144.0.7559.96（Linux）で file:// および loopback HTTP の閲覧を試したが、双方とも環境の管理ポリシーにより拒否（ERR_BLOCKED_BY_ADMINISTRATOR）。制限を変更せず終了したため、Browser 描画・寸法計測・操作・撮影の成功証拠はない。元の実 Browser 比較、SSR の実観測、HTTP fault injection、操作・フォーカス・スクロール・日付切替の実測、撮影、画像 Hash、独立 Reviewer の実行・Review 投稿は未実施。別担当の実行証拠を捏造しない。スクリーンショットを公開していない。初版候補の受入は保留。

## 独立検証で確認すること

review-checklist.md を正本とする。固定 Source / 対象 Package HEAD を取得し、合成 Plan を使用（成功する Place 取得、実 Visit を画面から隠さない）。直接アクセスの初回 SSR HTML と hydration、一覧からの遷移、手動 refresh と retry の pending / error / success、valid missing ID と invalid Route、500/503/不正 response 等の違いを観察。遅延時の edit Link DOM/幅・更新 button busy・Tab・Focus の退避/復帰/領域外移動尊重、Header/Toast/scroll、既存 Toast の残存、再試行での新値を検証。東京日付境界と復帰、320/390/1440幅、必要な短高、Reduced Motion、長文、file:// / HTTP の inline SVG、Font 条件を確認。全画面元画面と本体限定 Package の差分を記録し、無許可画像・raw log を公開しない。Draft plain COMMENT Review に受入可 / 条件付き / 不可と未検証を明記。

## 追加照合

通知本体 click でも error Toast を消去できること、観測された failure ごとの通知と newest-on-top、UiError の generic fallback を固定 Source の adapter / UiError / Page から確認し、behavior.md を補正した。HTML / CSS / Fixture は初版から変更しない。Package 内の README は静的照合と未受入を区別した記述にした。
