# Michi #nuxt — Application Shell / Branding / UI Feedback

> Status: Planned implementation brief — 2026-11-27。初回は計画文書のみ。2026-11-30の追加決定は末尾を参照。既存 Architecture の実装契約は変更しない。

## 現行構成と目的

`app/ui/layouts/default.vue` が Header / Navigation / main / Footer を既に所有する。`app/ui/parts/LoadingOverlay.vue` は local / fullScreen を持ち、fullScreen は native modal dialog で Header を含めて操作を抑止する。今回の目的は共通 Layout の改善と Query Loading の操作範囲の見直し。既存の UI Part と Toast adapter を維持する。

## Product / Visual Contract

- 正式な表示名は `Michi #nuxt`。既存の「路」の円形 Brand Mark、Michi の serif typography と既存カラー、サブタイトル `TRAVEL NOTES` を維持する。
- Header のブランド名は `Michi` と `#nuxt` を横並びにし、文字の baseline を揃える。タグは小文字、medium weight、Michi より一段小さい文字サイズ（初回の色付き案の相対比、概ね 80〜85% を出発点とし実画面で調整）。Michi と同じ大きさにしない。タグの色は グリーン `#007A57`。背景との可読性・コントラストを満たすよう調整する。縦組みは必要な箇所で許容するが、今回の Header は横組みを基本とする。
- `TRAVEL NOTES` は既存の小さなサブタイトルとしてブランド名の下に残す。`Architecture prototype` のラベルも表示する。狭幅では無理な詰め込みを避け、既存の折り返し・補助ラベルの省略方針を尊重する。
- Header を sticky（viewport 上端）にし、スクロール中も Navigation を利用できるようにする。背景、境界線、レイヤー、アンカー・フォーカスの見切れ、狭幅での高さ変動を確認する。
- Navigation の文言と順序は「ホーム」「旅行プラン一覧」「場所の一覧」を維持。現在の Route から Active State を導出し、Page ごとの手動指定や同じ意味の State を保持しない。リンクの意味、aria-current、キーボード操作、既存遷移先を尊重する。
- Footer を共通 Layout の所有とし、既存の紙色・余白・罫線・控えめな typography と整合した外観にする。文言は下記の実装要件を参照。Browser title / metadata、ブランドリンクの accessible name も新しい名称と整合させる。

## Loading / interaction policy

- 画面全体を覆う Query 読み込み・再取得中は Header の pointer / keyboard / navigation を利用可能にする。Header の実際の下端から viewport 下端まで全幅の Overlay を表示し、max-width の本文だけに限定しない。Sticky Header の折り返し、resize、scroll、狭幅、focus、Toast の重なりを確認する。対象コンテンツは必要な操作制限を維持する。
- 保存等の離脱を防止すべき実行中の mutation は Header も含む全画面の操作を止める。Loading animation と追加の確認 Modal を同時に表示しない。既に開始した保存の取り消しを意味しない。今回の対象は既存のアプリ内操作制限であり、ブラウザの強制終了・reload 等の完全な離脱防止を保証しない。未保存変更の確認・dirty 判定は後続。
- 読み込みと保存が重なる場合は保存の操作制限を優先し、複数の Overlay を重ねない。既存の取得・保存 lifecycle、失敗・再試行、Focus の意味を変えない。

## Nuxt 実装要件

- 既存 default Layout を活用し、Header / Footer を Page ごとに再実装しない。Navigation は既存 RouteName / NuxtLink の route-aware な挙動を活かす。HeaderNavigationDestination / tracking の行き先別計測を保持する。
- Footer の既存 `Nuxt 4 CQ UseCase → UI State` / `Travel domain is provisional` を維持し、Sticky Header と Layout の高さ・余白を整える。
- Query 用の Header を除く non-modal coverage を LoadingOverlay に自然に表現する。既存 fullScreen の native modal / inert / scroll lock / focus release 契約は保存・状態変更操作で維持する。local coverage は必要な箇所で保持する。各画面の実際の Query / Command と必須 refresh の関係を確認し、保存に伴う操作制限が早く解除されないようにする。名前・API は既存実装を踏まえ最小差分で判断する。
- Loading は Execution の isPending 等から導出する。UseCase / Execution / Domain / Transport へ UI の変更を持ち込まない。既存 handler guard、Form availability、interactionReleased / focus ownership を壊さない。
- Toast は現行の `ui/support/feedback/Toast.ts` / `createToastAdapter.ts` と client plugin を維持する。独自 Part / Host / Store を追加しない。Sticky Header / Overlay との z-index、通知位置、閉じる操作、既存通知寿命と SSR no-op を確認し、必要な表示上の修正のみ行う。

## Scope 外 / 後続

今回新たに分離する課題は Form の Dirty / Baseline と未保存離脱確認、およびその保存・再取得 lifecycle。関連する既存 Planned の [Form Editing Lifecycle](../architecture/planned/form-editing-lifecycle.md) に記録する。保存中の追加確認 Modal は導入しない。既存の他の Planned 項目の採否・優先順位は変更しない。

## Acceptance / verification

- 正常な Home / List / Detail / Create / Edit / Place / Budget の表示・遷移、現行の Navigation 計測、active / keyboard / focus を確認する。
- dev latency 等で初回 Query / refresh / failure / retry と Header navigation、保存中の全画面抑止・成功/失敗・必要な再取得、focus release、Toast の重なりと遷移後の表示を実ブラウザで検証する。
- Desktop / 320px 前後 / 短い viewport、Sticky Header の折り返し、スクロール、SSR / hydration、metadata と色のコントラストを確認する。既存の reduced-motion 契約を勝手に変更しない。
- 現行 AGENTS.md / DESIGN.md / Architecture Specification に従い、必要な確定文書・テストの整合、typecheck / test / build / diff check、独立 Review を行う。対象 HEAD と実測結果、未検証事項を記録する。Merge は別途 Owner 判断。

## 2026-11-30 — Application Shell / Feedback の追加決定

[静的 UI Reference Snapshot](../ui-reference/michi-application-shell/README.md) を今回の製品Visual Contractとして用いる。従来の実装計画で異なる記述がある場合、この節の対象に限り本節を優先する。Snapshotは実装Templateではなく、Application更新と同期しない。

### Header / Footer / Metadata

- Headerの生成HTMLは Brand Group（Brand Link と Architecture prototype）・Navigation の2群を基本とする。Brandは左、3メニューは右。Brand Link内は円形「路」、Michiと技術タグのbaseline、下段TRAVEL NOTES。既存のRoute判定、リンク、Accessibility、計測等は保持する。Framework固有のコンポーネント構造・CSS Module等は独立に判断する。
- Headerは幅 max 1240px、左右24px（560px以下14px）、通常上下18px / 16px、44px以上のリンク操作領域、狭幅でメニューを次行に。820px以下は補助Labelを非表示、短いViewportでは縦余白を縮める。実測Header下端をOverlay・Toast・scroll-paddingへ反映する。既存の狭幅での重なり・Focus修正を回帰させない。
- Architecture prototypeは上側のBrand Name/Tagと下側TRAVEL NOTESの中間付近に中心線が来るように少し下げ、0.62rem / weight 600 / letter-spacing 0.2em / uppercase / 999px radius / padding 5px 10px / line-height 1.3とする。背景・文字色は「路」の Brand Mark と同じ Ink / Paper とし、境界線も Ink にする。縦位置は4.9px下げる（2026-12-01調整）。
- Footerは技術表記の意味を保持しつつ、0.7rem / letter-spacing 0.08em / uppercase / padding 24px 0 36px / 狭幅縦並びの共通外観にする。
- HomeのBrowser titleは `Michi #nuxt — Travel plan prototype`、個別Pageは `Page title — Michi #nuxt`。正常ルート・開発用表示のSSR / hydrationでも整合させる。

### Loading / Toast

- Home「旅のつづき」は**一覧のデータ依存領域だけの局所Loading**にする。既存のHero・新規旅の入力/開始操作（存在する場合）、Header、Footer、全一覧へのLinkは引き続き操作可能。ページScrollは許可。見出しを維持し、カード・関連Error/Retry・状態依存操作は適切に制限し、初回でカードがない場合もLoading表示に必要な高さを確保する。実装されていないHome機能は追加しない。
- 局所Loadingは現在の62%より薄い黒ベール36%を出発点とし、既存Indicatorの形状を保ち、局所Spinnerは最大70px・深いローズ `#681938`、文言は Ink `#21312b` とし、Statusの背景Boxを設けずベール上へ直接表示する。背景の変化に対する視認性も確認する（2026-12-01調整）。薄いベールが他の既存Loading Coverageや保存中の全画面抑止へ無条件に波及しないようにする。Loadingの状態は既存Queryから導出し、追加のRequest/State機構を作らない。
- 一覧・詳細等でページ全体を覆うQuery LoadingはHeader下端からViewport下端まで62%のベール、本文操作とDocument Scrollを抑止し、HeaderのPointer/Tab/NavigationとToastの操作は許可する。Scroll位置を不必要に変えず、正常終了・失敗・Route離脱で確実に解除する。小さいViewportや内容の折返しでIndicator/Labelが見切れないようにする。保存中は従来どおり全画面抑止を優先し、追加確認Modalは重ねない。保存機能が未実装なら先行追加しない。
- Toastは本文の通常Flowから外した**Header下の固定浮遊レイヤー**に統一する。通知の出現・消滅で本文を押し下げず、Scroll時もHeader実測下端より下に置く。Desktopは右寄せ320pxのContainerを目安とし、480px以下では全幅、複数通知はViewportの残り高さに収め内部スクロール可能とする。Overlayより手前、Headerを覆わず、Close操作領域44px以上。極端に短いViewportでも閉じる操作とFocusが隠れないこと。エラー通知の持続・閉じる・再試行、SPA遷移後の通知、Page離脱後のFocus非干渉、既存の通知Identity/発行契約を保持する。通知が存在しない時に表示用の高さを占有しない。未実装の成功操作や汎用通知Storeを追加しない。
- 既存のreduced-motion方針はこの変更だけを理由に上書きしない。実装間の追加の挙動差が見つかった場合は報告し、無関係な契約変更は行わない。

### 追加受入条件

- Home / List、該当するDetail・保存画面等で通常・初回Pending・refresh・failure・retry・empty・遷移を確認する。HomeではHeader・全一覧Link・存在する独立入力を実際に操作でき、ページScroll可能。全体Queryでは本文操作とScrollのみ抑止しHeader・Toastは利用可能。解除後のScroll/Focus、Route離脱、既存の保存中抑止を確認する。
- Desktop / 820px前後 / 560px前後 / 320px / 短いViewportでHeaderのBrand/Label中心線・右側Menu・Footer、タグ色、実寸、折返し、文字の見切れ、Contrast、Sticky、Focusを実測。通知の有無・複数表示・Closeで本文の幾何が移動しないこと、Scroll位置、狭いViewportで閉じる操作の露出を実ブラウザで確認する。
- 既存のテスト・文書の契約で旧Coverageや通常FlowのToastを前提にしている箇所は今回の変更範囲で整合させる。最新の対象HEADで実装・検証・独立Review・指摘対応・再Reviewを行い、結果と未検証事項を記録する。MergeはOwner判断。
