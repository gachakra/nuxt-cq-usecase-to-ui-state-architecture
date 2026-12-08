# 参照元・抽出記録

## 固定点

- Source: `b6130c8b92022d761fcb1e62ae4d5915b266cd0b` (main)
- 既存 Plan List #103: `f16e4e304a3dfbf7da5750df2eaa611f74001adb`
- Home Journey #106: `adb35b874531c6a1b2ee0402c0ca93172622d33c`
- 共通Shell: 同じSource SHAの docs/ui-reference/michi-application-shell/ と現行実装。過去SnapshotのSpinner/Toast/Overlayを無条件に使用しない。

## Source mapping

| 製品上の論点 | Source path (上記Source SHA) |
| --- | --- |
| Create画面、入力、保存可否、遷移、Focus | app/ui/pages/travel-plans/new.vue |
| 初期値、日付交換、入力変換 | app/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanContentForm.ts |
| 入力妥当性 | app/contexts/TravelPlanner/kernel/TravelPlan/presentation/validations/TravelPlanContentFormValidation.ts |
| 地域コード・名称・検索 | app/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId.ts; domain/entities/Region.ts; presentation/view-models/RegionOption.ts |
| 初期URL地域 | app/ui/support/navigation/readDestinationRegionQuery.ts |
| 地域Widget | app/ui/widgets/DestinationRegionPicker/DestinationRegionPicker.vue; components/RegionSearch.vue; components/RegionChip.vue |
| Header/Footer、共通Style | app/ui/layouts/default.vue; app/ui/assets/styles/main.css |
| Loading/操作抑止 | app/ui/parts/LoadingOverlay.vue; LoadingIndicator.vue; Button.vue; app/ui/support/feedback/LoadingLabel.ts |
| Toast | app/ui/support/feedback/createToastAdapter.ts; app/ui/assets/styles/main.css |
| 作成エラー文言 | app/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUseCaseErrorDefinitions.ts; TravelPlanCreateUseCaseError.ts |
| 保存時の入力検証 | app/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase.ts |
| 削除アイコン | app/ui/parts/RemoveItemButton.vue; app/ui/assets/icons/x.svg; LICENSE.lucide.txt |
| Spinner license | licenses/epic-spinners-MIT.txt |

## 抽出判断（初版）

1. new.vueの基本情報fieldset、既存Stacked地域Picker、Actionsを静的HTML化。VisitのDOM、場所取得エラー・再試行・Query Loadingを除いた。元の canCreate は場所取得成功、訪問予定の存在検証にも依存する。今回はPlan本体のValidityだけを対象にするというScope差分であり、元実装の変更ではない。現行画面との比較は基本情報とActionsに絞り、Visitによる下方の高さ差を失敗扱いしない。
2. 現行main.css / layout / Create / Picker / RemoveItemButton / Loading CSSを抽出し、scoped selectorを静的HTML向けに調整。旧HomeのToast外観から共通Shape・Close SVGを再利用し、現行Header下・幅・Scroll・Close色/Focusへ更新した。Success icon/progressは静的近似であり実描画との一致は未検証。旧Vue3Toastify MIT noticeを同梱。外部Fontは同じURLのみ。
3. PackageのShellは既存Michi Application Shell UI Referenceのnext.htmlにある#nextブランド・Footer表記・色に置換。現行Nuの#nuxt（緑）/Nuxt 4 CQ UseCase → UI Stateとは意図的な表示差。技術構造の共有ではなく既定の製品ブランド差。Architecture prototypeの表示ラベルは現行共通Shellに合わせる。Active locationは旅行プラン一覧。
4. 静的保存中はdialog open + 固定ベール + inert shellで外観を示す。実際のnative top layer / scroll lock / Focus / keyboard制御を検証したことにはならない。成功通知例は遷移先を描画せず通知単体を示す。元画面はDetailへ遷移するため、このHTMLを実画面全体の一致対象にしない。
5. フィクスチャは合成の表示値。API DTOや内部構造の移植を指定しない。空欄・既知地域引継ぎ・帰着日未定・候補・全選択・空Highlight・保存中・失敗保持・成功通知を含む。静的HTMLは送信/検索を動かさない。保存button typeの違いは意図的。
6. 現行NuのInvalidInformation文言は「基本情報と訪問予定の入力内容を確認してください。」。Visitを含まない製品の文言はPrincipal Architect判断。現行のHighlight Enterに専用抑止はない。未確認の問題を無断修正しない。

## 初版検証状況

固定ソースの静的読み取りと変換のみ。実ブラウザ、元実装のRuntime、Screenshot撮影、独立比較、License再確認（通知ライブラリの現行配布物）、Handoff受入は未実施。参照元・Package SHA・環境・差分の固定、撮影の実測記録は独立Reviewerが追記する。未承認のBinaryは公開しない。

## 初回独立Reviewと修正

[Review 6238078177](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/135#pullrequestreview-6238078177) は `500621de08571b3beaedda02fbeb59a5c13fe757` を対象とする条件付き受入。Sourceは上記固定SHA。Chrome 158 / macOS 26.1、Desktop 1440×1000 DPR1、Mobile 390×844 DPR2 Touch、320px、390×180で比較。固定Sourceのnpm ci / 本番Build成功。地域・日付・Highlight・保存可否・遅延POST・503入力保持とFocus復帰・再送201・Detail route切替・Home開始入力初期化等はReviewer報告で確認。41枚の撮影結果は独立環境に保持（このCommitには未収録）。OSネイティブIME/日付Picker、実機Safari/Firefox、Pen、Screen Reader、Window Focus喪失時のTimerは未検証。

- P2: file://での外部SVG mask失敗に対し、同梱x.svgと同じgeometry/strokeを8 HTMLの削除ボタンへinline化。44pxのbuttonと20pxのicon、currentColor、aria-label/title、元AssetとLicenseを維持。直接閲覧とHTTPの再確認待ち。
- P3: 480px以下のToast containerは左右paddingのみ0、180px以下の上下0は維持。成功SVG pathはvue3-toastify v0.2.9の [Icons.tsx](https://github.com/jerrywu001/vue3-toastify/blob/v0.2.9/src/components/Icons.tsx) のSuccessから抽出（MIT notice同梱）。Closeの輪郭は観測された3px / offset 0pxへ合わせる（色は既存moss-dark、実描画の再確認が必要）。CSS行末空白を除去。
- P3: 作成時の全画面抑止はDetail route切替までであり、後続のGET完了まで延長しないことを明記。有効FormのHighlight欄の通常Enterによる暗黙送信も観測結果を記録。未検証事項と製品判断事項を分離。

初回の成果を新HEADの独立受入に読み替えない。修正箇所の直接閲覧、HTTP表示、Toast/Focus、変更された画像を中心に再検証する。画像再利用は元SHA・撮影SHA・変更の影響を照合し、未公開Binaryの公開はOwner判断を待つ。

## Focused Re-review と追加修正

[Review 6238371296](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/135#pullrequestreview-6238371296)（対象 `f9145118024ece31bfc443ddc271e817f958b429`）で初回P2と他のP3は解消。Chrome 158のfile:// / HTTPで8状態・34アイコンを確認、Mobile Toast位置（390×844: 枠135px / 本体139px、390×180: ともに105px）、Success SVG、仕様修正、diff checkも確認済み。21枚を再撮影し、元画面16枚・無影響の静的5枚をHash照合の上で再利用したとの報告。BinaryとManifestはローカル保持。

残るP3は390×180でCloseの3px / offset 0px輪郭の上辺がクリップされること。静的見本の高さ180px以下のみoffset -3pxへ変更し、通常高の輪郭、44px操作領域、Toast余白・位置・Scrollは維持する。元画面の意図的なAccessibility改善差分であり、Applicationには変更しない。低い高さでの四辺の可視性と通常高の不変性を再確認後に受入を判定する。元ApplicationのBuildやRuntime検証全体の再実施は不要。今回の修正による影響範囲のみ再撮影する。Publicationは別工程。
