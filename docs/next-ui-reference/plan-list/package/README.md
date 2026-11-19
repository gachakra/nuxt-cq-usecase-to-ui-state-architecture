# Plan List UI Reference Package（UI参照パッケージ）

旅行プラン一覧の構造・色・文字・画像・表示状態・操作仕様を、フレームワーク非依存で渡すための資料です。

- `index.html`：通常表示の静的HTML
- `states/*.html`：Empty / Error / Loadingの静的HTML
- `styles/shared.css`：共通CSS（Font・Color・Navigation等）
- `styles/plan-list.css`：一覧・Card・Refresh・LoadingのCSS
- `assets/*.svg`：実際のSVGを変更せず複製したもの（更新アイコンも含む）
- `fixtures/sample-plans.json`：外観確認用の訪問先・表紙期待結果を含むサンプル。実データやHTTP DTOではない
- `fixtures/place-illustrations.json`：訪問先名と専用画像・Fallback・探索ケースの対応表
- `behavior.md`：利用者から見える状態・操作・遷移・画像選択・Accessibility
- `screenshots/`：ブラウザで描画した**製品UI参照のみ**の画像。修正後のError / Loadingは再撮影待ちであり、旧画像を完成品として提供しない

通常表示は `index.html` をブラウザで開くか、静的HTTPサーバから参照します。HTMLにあるリンク先やRefreshは**動作するアプリではありません**。挙動は `behavior.md` を基準に実装してください。

技術的な紹介が写った元画面の比較画像は、引き渡し対象ではなく作業側に隔離している。画像の文字だけを後から消す加工は行っていない。

画面のFontはGoogle Fontsを参照するため、外部通信不可の場合はFallbackになります。参照画像が静的HTMLのレンダリングであることと、元アプリのブラウザ実測済みであることは区別してください。

読み込み中のSpinnerにはEpic Spinners由来のMIT素材を含みます。ライセンスは `licenses/epic-spinners-MIT.txt` を参照してください。
