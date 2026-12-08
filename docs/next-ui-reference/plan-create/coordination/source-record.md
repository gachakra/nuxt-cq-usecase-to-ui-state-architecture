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
