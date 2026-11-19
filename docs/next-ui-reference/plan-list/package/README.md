# Plan List UI Reference Package（UI参照パッケージ）

旅行プラン一覧の構造・色・文字・画像・表示状態・操作仕様を、フレームワーク非依存で伝えるための資料です。**参照資料のディレクトリ構成やCSS Class名は、移植先の実装構造を指定しません。** UIの表示・操作上の契約を守りながら、実装先で適切な構成を決めてください。

## 収録内容

- `index.html`：通常表示の静的HTML
- `states/*.html`：Empty / Error / Loadingの静的HTML
- `styles/shared.css`：共通CSS（Font・Color・Navigation等）
- `styles/plan-list.css`：一覧・Card・Refresh・Loading・Error ToastのCSS
- `assets/*.svg`：画面に使用するSVG（更新アイコンを含む）
- `fixtures/sample-plans.json`：外観確認用の訪問先・表紙期待結果を含むサンプル。実データやHTTP DTOではない
- `fixtures/place-illustrations.json`：訪問先名と専用画像・Fallback・探索ケースの対応表
- `behavior.md`：利用者から見える状態・操作・遷移・画像選択・Accessibility
- `screenshots/`：Desktop / Mobileの実ブラウザ撮影画像と撮影条件
- `licenses/`：SpinnerおよびToastの参照素材に関するライセンス表示

## 表示資料と動作の区別

`index.html` はブラウザまたは静的HTTPサーバで表示できます。各HTMLは**外観と構造を確認するための静的な参照**であり、Navigation、Refresh、Toastの閉じる操作、Loading中のModal操作抑止を実装していません。製品の動作仕様は `behavior.md` を参照してください。

画面はGoogle Fontsを利用します。外部通信できない環境ではFallback Fontになり、撮影画像と外観が異なる場合があります。

## スクリーンショットの収録状況

現在、**通常・Empty・Loading・ErrorのDesktop / Mobile計8枚**を実ブラウザ撮影済みです。Loadingは背景と位置を比較確認済みで、Errorも通知の位置・寸法・形状・Responsiveを照合しています。ただし、収録済みのError画像2枚は本文が元画面より1px上に描画される旧CSSで撮影されています。現在のCSSでは元の行高へ修正済みですが、**修正後のError 2枚の再撮影と最終Visual確認は未完了**です。画像を最新CSSの撮影結果と誤認しないでください。

画像の一覧は [screenshots/README.md](screenshots/README.md)、撮影条件は [screenshots/capture-notes.md](screenshots/capture-notes.md)、個別画像のメタデータとSHA-256は [screenshots/capture-manifest.json](screenshots/capture-manifest.json) を参照してください。

## ライセンス

Loading SpinnerにはEpic Spinners由来のMIT素材、Error Toastの静的な外観参照にはvue3-toastify由来のMIT素材を含みます。対応するライセンスは `licenses/epic-spinners-MIT.txt` と `licenses/vue3-toastify-MIT.txt` です。実装先で異なるライブラリを採用する場合は、採用するライブラリのライセンスも確認してください。
