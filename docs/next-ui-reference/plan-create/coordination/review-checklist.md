# Independent Reviewer — Plan Create Handoff checklist

検証開始時にPR HEAD、Source `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`、base ref/SHAを固定。独立Cloneで検証し、共有Checkout/branchを変更しない。Draft維持なのでplain COMMENT Reviewで報告、本文に Handoff 受入可 / 条件付き / 不可 を明示する。実装/修正/Commit/Push/MergeはReviewerの通常権限外。

## 比較

- Source Build / Browserで直接アクセス・地域引継ぎ・入力・日付逆転/同日/空・Highlight追加削除・不正入力・作成可能を確認。現行SourceのVisit依存は成功する場所取得状態で比較し、抽出差分を区別する。
- 基本情報・文言・Typography・余白・地域候補/Chip・native date・Actions・Desktop/Mobileの実測。Header/Footerは既存Shellのブランド差を除き、Create固有の比較を優先。320pxのoverflow、390px、1440pxを確認。既に検証済み共通UIを無意味に全画素再測定しない。
- 地域の検索表記、選択済み除外、順序、0件/全件、IME/Keyboard/Pointer/Touch、Chip削除Focus、Highlight削除Focus。日付・タイトルの制約とNative Form submitの挙動、初期タイトル上書き防止。
- 有効入力で実際に作成、POST遅延中の全画面/Scroll/Keyboard/Escape/連続操作抑止、失敗時のToastと全入力保持・再送、成功通知と実際の遷移、Home初期化、キャンセル。合成Fixture/隔離環境で実データを変更しない。成功通知例は通知だけを比較。場所取得Loadingとは別。
- 現行ToastのClose/Focus/通知寿命、Header高追従、狭い高さ、成功icon/progress。Spinner/Modalの見た目と動作（Reduced Motion含む）。既存共通UIとの差分は必要な範囲を比較。
- Package単独で閲覧できること、全相対Asset/Style、表示Fixture、第三者License、内部設計/Source SHA/Repository URL/Agent議論が引渡し側に混入しないこと。
- 未検証項目・意図的な差分・残存指摘を明示。P3を含む修正指摘は報告。Ne側の成功後遷移/入力拒否文言を決定しない。

## 撮影と記録

推奨: Desktop 1440×1000、Mobile 390×844、必要に応じ320px・低いviewport。ja-JP / Asia/Tokyo / Light、DPR・Browser/OS/version・Font取得状況・Motion・capture時刻・各対象SHA・状態・操作手順・PNG寸法/Hashを記録。静的と元画面のCreate基本領域、候補、保存中、失敗、成功通知を中心に必要な画像を撮影。元画面のVisitを消す加工はしない。撮影結果をPNG加工・合成で代替しない。success toast は自動消去前、保存中は遅延を利用した実UIを撮影。全画面と要素比較を適切に選択。

引渡し用screenshots/には静的画像と中立な撮影条件のみ。元画面・Source SHA・比較結果・撮影Manifestはcoordination/evidence/に分離。未撮影の場合は作成しない。画像公開は現行Role/Publication SecurityとOwnerの個別承認に従い、許可されない場合はローカル保持・非公開報告。最終公開HEADが変われば影響範囲を照合して再Review。完成したPackageの固定SHAと受入判定を示す。
