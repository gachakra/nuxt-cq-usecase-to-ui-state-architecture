# Home「旅のつづき」独立撮影・検証記録（2026-11-20）

> 初回SHA `612899bc338327d3d13547ee735964c0a664a3e3` の履歴記録。指摘の解消・現行画像と最終検証は [再撮影・最終確認記録](capture-final-review-2026-11-20.md) を参照。下記の保留判定とError差分数値は初回時点のもの。

対象Package SHA: `612899bc338327d3d13547ee735964c0a664a3e3`。固定元実装: `6e38007419f992b5f192ee13cdbe6db3e72048cb`。両SHA間で`app/`・`server/`・`shared/`・Nuxt設定・依存定義は同一。対象SHAのDetached Cloneで`npm ci --offline`と`npm run build`を実施し、Build成功。共有CheckoutのHEAD・Working Tree・Indexは変更していない。

## 撮影と再現条件

Chrome 157.0.8103.79、Playwright 1.65.1、macOS、headless、Desktop 1440×1000 / Mobile 390×844 / Normal追加320×844、DPR 1、ja-JP、Asia/Tokyo、Light、通常Motion。Node/Nuxt・静的配信のlocalhost待受とChrome起動は所定のSandbox承認で実行した。Web Fontと画像の読込・2回の描画Frameを待ち、ポインターを左上へ移動。全44枚をこの検証で新規撮影し、画像加工は行っていない。

- `package/screenshots/static-*`: 静的Packageの21枚。各状態の全ページとセクション、320pxの通常全ページ。製品参照向けの条件・Manifestを同じFolderへ置く。
- `coordination/evidence/original-*`: 元実装の23枚。5状態の全ページとセクション、元SeedのSSR/Hydration通常全ページ2枚、320pxの通常全ページ。元画面にArchitecture説明があるため、Packageへ混入させない。
- [全撮影Manifest](evidence/capture-manifest.json): 撮影日時（UTC、JSTは+9時間）、Viewport、実PNG寸法、SHA-256、Source種別。
- [Browser測定](evidence/browser-measurements.json): 状態別DOM/Computed Style/矩形、Responsive、操作と日付・選別条件の実測。矩形Yは`getBoundingClientRect().y + scrollY`であり、要素撮影後のFixed ToastはViewport座標ではない。ToastのViewport座標は全ページPNGの比較矩形を参照する。
- [Asset照合](evidence/asset-verification.json): SVG 11点の固定元とのバイト一致、同梱MITと実際のvue3-toastify Licenseのバイト一致。

## 日付とデータ

日付変動でサンプルが変わることを避け、元ServerとBrowserの`Date`を日本時間2026-10-12へ固定した。タイマーは通常進行し、元Sourceは編集していない。実撮影時刻はManifestの2026-11-20であり、表示判定用の日付とは区別する。

元のSeedをそのままSSR表示した2枚はVisitなしのFallback画像。Static Fixtureと局所比較する通常画面は、`/places`からHeaderのHomeリンクでSPA遷移し、BrowserのPlan GET応答をFixtureと同じタイトル・期間・地域・Status・Visit順へ置換した。サーバーの保存データは変更していない。両者を混同せず、`original-seed-ssr-*`と`original-normal-*`で区別する。

Loadingは同じSPA GETを未完了で保持、Emptyは`[]`、ErrorはHTTP503。No eligibleは元の5件を保ち、Browserを日本時間2028-01-01にしてSPA遷移した。ErrorのGETには通信層の自動再試行1回があり、手動Retry開始時の累計は3通信。これを手動の多重実行と誤認しない。

## 結果と意図的差分

- 1440/390pxのNormal / Loading / Empty / No eligible / Errorで、セクション内部の寸法・文字・Card/SVG画像・主要Computed Styleは一致。通常CardはDesktop 1112×195.40625px、Mobile先頭326×164.75px。見出しはh2、Cardはh3、装飾画像は空alt、全域リンクのPseudo Element、role=status/alertとaria-busyを確認した。
- 先行Hero・新規作成セクション・Architecture領域の除外と非表示h1は既定Scope。外枠の追加余白とセクションのページ内Y位置は全画面一致の対象にしない。DesktopのナビはPrototypeラベル除外によりX=523.1875→1004.625pxへ移動する。幅335.375px・高さ44pxは共通。Mobileはラベルが元から非表示のためこの移動はない。
- セクションのCSS高さは一致するが、元画面のYに小数があるため、要素撮影PNGの丸めで高さが1px違う。これはCSS寸法差を示すものではない。
- 320/560/561/620/621pxで、通常と長いタイトル・9地域のDOMストレス表示を比較。横スクロールなし、画像・Card・タイトル・地域の矩形が一致。Stress表示は通常画像へ混入させていない。
- 最大3件、終了日=今日を含む、終了済み除外、旅行中の終了日順・同順位の取得順保持を実表示で確認。意図的に日程順を崩した未来プランも取得順を維持した。
- Visitの先頭割当、未割当から後続の割当、全件未割当、訪問なし、画像共有の5ケースを確認。静的Fixtureと元Cardの表紙選択規則が一致する。
- Card画像の中心を実クリックしてDetailへ遷移、Keyboardで「すべてのプランを見る」→一覧、Emptyの「最初のプランを作成」→作成画面への遷移を確認した。Static側はhrefと見た目を照合し、実Navigationが実装済みとは扱わない。
- Keyboard Retry→Loading（aria-busy=true、Retryボタンは消える、全一覧リンクは表示）→成功3件。連打による追加GETなし。Error Toastは5.5秒経過後も残り、本文クリックとCloseのKeyboard操作で閉じる。
- Keyboard modalityで500msと描画Frameを待ったFocusは両画面一致。Card/RetryはMoss-dark 2px・offset3px、Toast Closeは44×44px・Moss 2px・offset2px。単にマウス操作後に`.focus()`した場合の`:focus-visible`なしを、不一致と取り違えない。Static Closeのaria-labelは日本語「通知を閉じる」、元は`close`という文言差がある。
- JavaScript無効のSSRでも期待3件。Serverを2026-10-12・Browserを2028-01-01とした引き継ぎはServerの3件を維持し、SPA再訪では2028-01-01で対象0になることを確認。Browserのpageerror/requestfailedは0件。任意の全日付・全ブラウザ・Screen Readerの実機検証を主張しない。

## 未解決の指摘と受入

1. **P2: Error Toast Close SVGのpath欠落**。`package/states/error.html`のClose pathは`...2.48 3l3.75 3.75z`で終わり、元の`L9.98 3l1.48 1.48-3.75 3.75z`が抜けている。右上側の線が欠け、形状が異なる。両Viewportとも1階調を超える差17px、最大77階調がCloseの6×5px領域に集中する。Toast全体の差はDesktop 50/31200px、Mobile 41/29640px。残りは最大1階調の微小描画差であり、SVG形状差と区別する。
2. **P3: Coordinationの選別条件が旧記述**。`review-checklist.md:16`と`task.md:57`の未来開始日順は、実装・`behavior.md`・依頼コメントの取得順保持と異なる。製品仕様を変更せず、チェック基準を揃える提案。
3. **P3: Package内の受入来歴コメント**。`package/styles/home-journey.css:38`の「受入済みPlan List参照」は参照Packageの受入経緯であり、Packageだけを引き渡す境界から外れる。中立なCard Styleの説明へ変更する提案。

独立レビューの結論は**Handoff保留**。主な外観・状態・操作は一致したが、Close SVGの忠実性と上記記述を修正後、固定SHAで再確認する。HTML/CSS/behavior/READMEは変更していない。Draft維持・未Merge。スクリーンショットと本記録の公開可否はPR単位の許可に従う。
