# Home「旅のつづき」再撮影・最終確認記録（2026-11-20）

検証対象Package: `9e4fdde01a012e2393041e0195d3ac5660d00169`。元実装: `6e38007419f992b5f192ee13cdbe6db3e72048cb`。初回検証: `612899bc338327d3d13547ee735964c0a664a3e3`。

## 差分と再利用

初回からの差分を全件確認した。変更はClose SVG、CSSの来歴コメント、Task/Checklistの出発前の取得順記述の4ファイル・各1行。アプリ本体、Server、共通Style、挙動仕様、Fixture、Asset、Licenseは不変。CSSはコメント除去後に完全一致した。比較する元実装も固定元SHAと同一である。

[再利用照合](evidence/reuse-verification.json)に旧/新Git Blobと判定を記録した。Errorの全画面・セクション各2種×Desktop/Mobile×静的/元画面の**8枚を新規撮影**し、残り**36枚は再利用**した。合計は静的21枚・元画面23枚、44枚。再利用画像の撮影日時・撮影対象SHAを現在のものへ書き換えていない。

[全撮影Manifest](evidence/capture-manifest.json)は画像ごとの撮影時SHA・撮影日時・実PNG寸法・SHA-256・再利用/再撮影を区別する。製品用Manifestには元SHAや比較経緯を含めない。初回の[実測記録](evidence/browser-measurements.json)は初回SHAに固定したまま再利用範囲を明示し、旧Errorの撮影行と現行の画像Hashを混同しない。Errorの現行測定は[再撮影結果](evidence/error-recapture-9e4fdde.json)を正とする。

## Error再撮影

隔離されたDetached Cloneにて`npm ci --offline`、`npm run build`成功。Chrome 157.0.8103.79、Playwright 1.65.1、macOS、headless、DPR 1、ja-JP、Asia/Tokyo、Light、通常Motion。Desktop 1440×1000 / Mobile 390×844。Node/Browserの表示判定用Dateを日本時間2026-10-12に固定し、タイマーは通常進行。実際の撮影日時はManifestのUTC（JSTは+9時間）を参照する。

元画面は`/places`からHeaderのHomeへSPA遷移し、一覧GETへ503を返してInline ErrorとToastを発火した。Font・画像読込・描画と通知の出現Animationを待ち、ポインターを左上へ移動。全ページと実Browserの要素撮影を保存し、PNGの加工・合成・描き足しはしていない。

| 比較対象 | Desktop | Mobile |
| --- | --- | --- |
| Toast全体 | 312×100px、差33/31200px、最大1階調 | 390×76px、差24/29640px、最大1階調 |
| Close | 44×44px、差0/1936px | 44×44px、差0/1936px |
| 1階調超の差 | 0px | 0px |
| SVG path | 元と完全一致 | 元と完全一致 |
| Close Focus | Moss 2px・offset2px | 同左 |
| Retry Focus | Moss-dark 2px・offset3px | 同左 |

前回のCloseの6×5px領域にあった17px・最大77階調の差は解消。残る最大1階調の微小描画差と形状の欠落を区別した。Inline/Toastの文言・見出し・領域寸法も一致している。

FocusはKeyboard modalityで操作し、500msと描画Frameを待って測定した。Retry→Loading（aria-busy=true、Retryボタン消去、全一覧リンク維持）→Emptyへ回復し、連続Enterによる追加GETなし。通信層の503自動再試行を含む合計3通信と、手動の再要求を区別した。Toastは回復後も残り、Keyboard Closeで終了した。Browserのpageerror/requestfailedは0件。静的HTMLのRetry/Closeを動作済みとは扱わない。

## 指摘の解消と受入範囲

- P2 Close SVG: 上記実測で解消。
- P3 出発前の順序: `task.md`と`review-checklist.md`が取得結果順へ揃い、実装・behavior.mdと整合。
- P3 Package内の受入来歴: 中立なCard Style説明へ変更済み。PackageのHTML/CSS/Fixture/文書に元Source Path、Repository URL/SHA、Agent議論がないことを再確認。
- README: ユーザーの事前承認を得た末尾2文だけ、撮影条件へのリンクとbehavior.mdに沿う実装時検証の案内に変更。その他のHTML/CSS/挙動仕様には手を加えていない。

**内容に関する独立判定: Handoff受入可。未解決の実質的指摘なし。** 初回の選別・Navigation・画像選択・Responsive・SSR/Hydration・通知持続の結果は、所有Source/契約が不変であることを確認した範囲で再利用した。今回はErrorのBrowserを再実行しており、全ての検証を新たなSHAで再実行したとは主張しない。

前提として、先行Hero/新規作成/Architecture領域の省略、非表示h1、Desktop Headerの開発向けラベル除外によるナビ位置の変化、周辺余白とページ内Y位置、要素撮影PNGの丸めによる1pxの高さ差は既定の抽出差分である。Static Closeラベル「通知を閉じる」と元の`close`の言語差も記録済み。単一ブラウザの結果であり、他ブラウザ・Screen Readerの実機動作まで保証しない。

## 公開と最終確認

ユーザーのPR #106限定許可により、撮影画像・Manifest・実測比較記録と承認済みREADMEの2文だけをDeveloper Botの正規経路で公開する。Reviewer通常権限の拡張は行わない。製品用は`package/`、元画面と比較証拠は`coordination/`へ分離する。

公開後、ReviewerとしてRemote Commitの親SHA・変更範囲・Bot author/committer・全ファイルの内容・44画像のHashを確認し、公開SHAに対する最終COMMENT Reviewで結果と受入可否を確定する。本記録を含む公開Commit SHAはそのReviewで特定する。共有CheckoutのBranch/HEAD/Index/Working Treeは保持し、PRはDraft・未Mergeを維持する。
