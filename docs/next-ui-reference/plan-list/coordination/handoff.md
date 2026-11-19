# Plan List UI Reference — Coordinator向け引き渡し指示（独立版）

## Task

添付された **Plan List UI Reference Package** を唯一の製品UI参照として、旅行プラン一覧の画面を実装する。

参照パッケージには通常表示・Empty・Error・Loadingの静的HTML、CSS、SVG、表示サンプル、挙動仕様が含まれる。実装時の意味・状態・UI振る舞いは `behavior.md` を参照する。各Static HTMLは実動作するアプリではなく、描画構造と見た目の仕様である。

## 要求

- HTMLのSemantic Structure・Class・ARIA、色、Typography、Spacing、Responsive、SVG Assetを基準に画面を再現する。
- 一覧取得、手動更新、Loading / Error / Empty / Success、Plan Card、詳細・作成・Headerへの遷移を実装する。
- 各カードのStatus、日付、地域、表紙画像/Fallback選択規則を仕様どおりにする。
- 利用者操作のStateと、サーバ取得データを適切な所有者に保持し、SSR / hydration・Keyboard / Focus・操作可能性を検証する。
- React / Next.jsに自然な設計を独立に判断し、初期段階ではCQ/UseCaseや特定の新規State管理Frameworkの導入を前提にしない。
- DesignerがブラウザでDesktop/Mobile、長文、Focus、画面状態の一致を確認し、Reviewerが固定SHAで独立に評価する。未検証は明記する。

## スコープ

最初の実装SliceではPlan Listと必要な最小限の共通UIに集中する。未実装の作成・詳細画面について動作済みと装わない。参照をもとに既存デザインを意図なく再設計しない。

## 受入条件

- Desktop/Mobileの見た目が参照パッケージと一致する（外部フォントや実ブラウザ条件の差は根拠付きで説明）。
- 通常・0件・Loading・Error・Refreshが利用者に確認できる。
- カードの表紙・状態・日付・遷移、Keyboard/Focus、Responsiveを検証する。
- Lint、Typecheck、Test、Buildを実行し、成功・未実施を区別して報告する。
