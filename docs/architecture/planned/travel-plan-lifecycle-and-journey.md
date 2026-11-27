# TravelPlan の期間分類・CreationDraft・TravelJourney

> **Status: Planned / product and domain exploration — 2026-11-27（PR #115）**
>
> 本文は将来の製品仕様・Domain 設計の検討記録であり、未実装機能の採用・着手や新たな Architecture Rule を宣言しない。#115 で扱う帰着日の任意化、TemporalStatus への変更、Nested Status の試験導入、Archive の定義のみの追加は、同 PR の実装契約と正式 Owner を参照する。

## 1. 背景と意味軸

現行の TravelPlanStatus は Draft / Ready。作成済み Plan を Draft として保存し、準備完了と下書きを一つの軸に置いていた。しかし登録、準備、予定期間、実際の旅行、記録操作はそれぞれ独立した意味・Lifecycle を持つ。単一の Status へ混在させない。

| 意味軸 | Concept の候補 | 方針 |
| --- | --- | --- |
| 未登録の作成途中データと正式登録 | TravelPlanCreationDraft / TravelPlan | 独立した identity / persistence。正式登録済みを表すためだけの RegistrationStatus は不要 |
| 旅行の準備 | TravelPlanPreparationStatus（Preparing / Ready 等） | 必要な製品要件が生じるまで保留 |
| 予定期間と基準日の関係 | TravelPlanTemporalStatus（Upcoming / Ongoing / Past） | #115 の実装対象。日付から導出し、永続化しない |
| 通常利用と保管 | TravelPlanArchiveStatus（Unarchived / Archived が第一候補） | #115 は定義のみ。Archive / Restore の実機能は後続 |
| 公開・共有の方針 | TravelPlanVisibility（仮称） | 製品要件・公開の意味は未決。Auth の認可とは別軸 |
| 実際の出発・帰着・中止 | TravelPlanProgressStatus（NotStarted / InProgress / Completed / Cancelled 等） | 必要性・所有 Concept を再検討。現時点で導入しない |
| 移動記録の Lifecycle | TravelRecordingStatus（仮称） | 記録機能の具体的要件から検討。旅行全体の開始とは別 |

### 登録と下書き

- 将来の CreationDraft は実際の TravelPlan と別のデータとして永続化する。別 DB entity / record / table を前提に検討し、同一 Plan の Draft → Registered status 遷移へ押し込まない。物理 DB を別インスタンスにすることまでは決定していない。
- ID・登録操作・再開・autosave・retention・重複登録防止等は既存 Persisted Draft modeling の正式契約と整合する。正式登録済み Plan は帰着日未定でも成立する。
- 一覧で下書きと正式 Plan を混在させる場合は、表示用 item の種類（Draft / Plan）の判別可能な Union 等を候補とする。共通 status を永続化する理由にはしない。具体的 ViewModel、取得契約、並び順、Draft の日付分類は未決。
- 個別の Named Constant Set を基本とする。#115 では独立した Concept を上位 Object に集約する方法 C を Temporal / Archive で試す（下記参照）。不要な他の軸や TypeScript namespace は先行実装しない。

## 2. 期間別一覧と TOP

製品として、将来は現在の旅行に素早くアクセスし、これからの旅行を計画し、過去の旅行を振り返れるよう、期間中・未来・過去を分けて表示する。

- 出発日が基準日より後: Upcoming。出発日が基準日以前で帰着日が基準日以降、または未定: Ongoing。指定済み帰着日が基準日より前: Past。日付単位の両端は inclusive。
- 帰着日未定は終了済みを意味しない。過去出発でも TOP の対象とし、実際に旅行中であることを保証するわけではない。予定日と実績日を混同しない。
- #115 は既存 TOP preview（最大3件）と既存 Card / Detail の表示枠を活用する。新しい期間別一覧、tab、section、検索・pagination の server-side 化は別 Task。既存の期間判定を TemporalStatus と整合させ、別々の重複判定を作らない。
- 将来の検索では分類・順序・基準日（現行 Tokyo 暦日）を明確にし、client/server 間の時差や日付変更時の freshness を検討する。TemporalStatus は時計の経過で変わる派生値であり、DB に保存して同期する status ではない。

## 3. 日程が重複する Plan

- 同じ期間の Plan を複数登録できる。地域別の計画、長期旅行の分割、代替計画などの利用を妨げない。重複は Domain invariant violation ではない。
- 将来、保存や閲覧時に「同じ期間の旅行プランがあります」等の非阻害的な注釈と該当 Plan 一覧・リンクを表示する案を検討する。ユーザーの保存を拒否せず、日付を自動変更しない。
- 判定の対象（自分の Plan / Draft 等）、inclusive 境界、同日、帰着日未定を含む可能性としての重複、編集時の自己除外、通知タイミング、取得範囲は未決。未定を確定した無限期間や実際の旅行と断定しない。重複確認のためだけに全件 client fetch を必須にしない。
- #115 では重複の許容を維持するだけで、注釈・一覧の機能は実装しない。

## 4. TravelJourney（仮称）— 計画と実績の分離

TravelPlan は予定・計画。TravelJourney は実際に行った旅を表す独立した Concept の候補。

| 計画（TravelPlan） | 実績（TravelJourney 候補） |
| --- | --- |
| 予定出発日・帰着日 | 実際の出発・帰着日時 |
| 訪問予定地 | 実際の訪問・訪問日時 |
| 見積・予算 | 実支出・計画との比較 |
| 旅でやりたいこと | 写真・旅行メモ・振り返り |
| 予定の地図・ルート | 実際の移動経路・距離・時間 |

- 予定と実績を比較できることが価値。予定変更と実績記録を混同しない。Journey が Plan を必須とするか、Plan なしの Journey、1 Plan に複数 Journey / 複数 Plan に1 Journey（地域分割等）、関連付けの変更、identity・ownership・保存範囲は未決。
- 閲覧、編集、訪問済みチェック、支出、写真・メモ等の基本機能に「旅行開始」操作を一律要求しない。予定日を過ぎても開始操作しないユーザーを不必要に妨げない。
- 実際の出発・終了操作に意味が生じるのは、実績の期間・集計、記録開始、通知、振り返りレポート等の具体的な製品要件がある場合。ProgressStatus が必要か、TravelPlan ではなく Journey が所有すべきかをその時点で検証する。
- 移動記録を開始 / 一時停止 / 再開 / 停止する Lifecycle は、旅行の進行とは独立し得る。例: 旅行中でも記録停止できる、予定より早く出発して記録できる、複数の記録区間を持てる。GPS 記録がないことを旅行未開始とは判断しない。
- GPS 自動記録・位置情報共有を扱う場合は、ユーザーの明示的な許可、プライバシー、停止・撤回、位置情報の保存・削除、OS / Browser の background 制約、電池・通信・外部 Provider の制約を検証する。予定日だけで自動追跡を開始しない。位置情報の永続記録・バックグラウンド記録が現行 Web アプリで可能と仮定しない。
- 地図表示自体と GPS 軌跡の取得は別機能。具体的な記録要件を確認してから Kernel / Capability / Context の境界を検討する。TravelJourney の名称・独立 identity・集約境界を現時点で正式確定しない。

## 5. Archive / Restore — 保管と通常利用

- Archive は旅行の終了・中止・削除を意味しない。ユーザーが不要になった Plan を通常一覧や TOP から外し、データを残して参照・復元できる製品機能の候補。帰着日未定の Plan が長期間 TOP 対象に残る場合にも、ユーザー自身が整理できる価値がある。
- 論理削除の代用品にしない。Archive と Delete は異なる Operation / lifecycle。削除の実装方式（物理削除・論理削除）は別途判断する。
- `TravelPlanArchiveStatus` は現在の保管状態を表す。第一候補は Unarchived / Archived（Active は他の意味軸と混同しやすい）。Frontend は nullable timestamp の有無を利用箇所ごとに判定するのでなく、Named Concept とその状態判定 API を使えるようにする。
- `archivedAt` はアーカイブ日時として意味を持つため、状態と区別して保持する。現在の Archive がない場合（新規、復元後）は HTTP では null を返す案、内部は既存 absence 契約に合わせる。再 Archive は新しい日時。過去の Archive / Restore 履歴が必要なら独立した履歴を検討し、現在の archivedAt と混同しない。
- DB に archive_status と archived_at の双方を保持する案、日時のみを保持して Server / Domain で状態を導出する案は未決。両者を独立した書き換え可能な State にしない。両方を保持するなら Archive / Restore の atomic な更新と status / timestamp invariant を保証する。API で status を返すか、Frontend Domain で導出するかも別の判断。
- 将来の候補: TravelPlanArchiveUseCase / TravelPlanRestoreUseCase、通常一覧・TOP・検索からの除外、保管一覧と復元導線、Server-side filtering、Command 後の関連 Query refresh / Query Data Mutation の検証。アーカイブ済みの閲覧・編集可否、Budget / Visit / Journey への影響は未決。
- #115 は Archive の Constant Set・Literal Union Type と集約への追加のみ許容。Archive / Restore・timestamp・DB / HTTP / UI / Command の実機能は実装しない。

## 6. Visibility と Auth — 公開方針とアクセス権限

- 公開・共有は製品仕様が未決。SNS 化、一般公開、検索掲載、招待・共同編集、リンク共有を前提としない。Private / Unlisted / Public は語彙候補であって採用決定ではない。
- Plan 固有の公開方針は TravelPlanner の Domain Concept（TravelPlanVisibility 等）、Subject の Role / Permission / ResourceAccessGrant 等は Auth 側の独立した Concept とする案を検討する。同じ語彙や Domain Object を両 Context に強制しない。公開方針と個別ユーザーの閲覧・編集許可は異なる。
- 例えば公開 Plan でも一般閲覧者に編集権限はない。非公開でも明示的に許可された相手は閲覧できる案があり得る。具体的な public / private の意味、リンクの扱い、個別付与・撤回、招待の owner、認可の統合責務は未決。
- Server-side Authorization が操作ごとに公開方針・対象 Resource・Subject・権限を評価する。Frontend の表示判定だけでアクセス制御を成立させない。Context 間の依存・contract と Privacy は要件確定後に検討する。
- Visibility が状態か公開設定値か、Nested Status の配下に置くかも未決。#115 で Visibility の定義・値・Auth・共有機能を実装しない。

## 7. Nested Status と Concept-owned Operations

- 親 Concept 名の省略（PlanStatus / Status 等）は Repository 全体の [命名検討 Proposal](module-context-and-concept-naming.md) へ分離し、今回は TravelPlanStatus 等の完全名を維持する。
- #115 で方法 C を試す。TravelPlanTemporalStatus / TravelPlanArchiveStatus の独立 file と同名 Literal Union Type を維持し、TravelPlanStatus Object が集約する。`TravelPlanStatus.Temporal.Upcoming` / `TravelPlanStatus.Archive.Archived` のような利用を可能にする。TypeScript namespace 構文や大きな一体 Object（方法 A）を採用しない。
- `TravelPlanStatus.Temporal.from(plan, today)` は独立した Temporal Concept の pure operation。基準日を明示する。Archive の実データが導入されたら `TravelPlanStatus.Archive.from(plan)` と `TravelPlanStatus.from(plan, today)`（複数軸の snapshot）を検討する。前者の状態判定・後者の集約は意味責務が違う。未実装の状態を返すために仮値を導入しない。
- Constant Set と同名 Literal Union Type は method の追加で function を union に混ぜない。個々の Concept の独立性、明示 import、IDE discoverability、型絞り込みを実コードで検証。共通 API だけのために全 Concept を巨大 file にまとめない。
- Status / Enum の各値は条件・意味・境界を JSDoc で説明する。適用する正式規則は coding-rules の Named constant sets を参照。

## 8. 実装範囲と今後の検証

#115 は帰着日任意化、TemporalStatus への移行、Nested Status 方法 C、Archive の定義のみ、Formatter 整理まで。Archive / Restore は比較的早期の後続候補。CreationDraft、Preparation / Progress、Journey、Recording、重複注釈、期間別一覧、Visibility / Auth は後続課題。優先順位と PR 単位は具体要件に応じて判断し、予定と実績の分離や namespace 検証を理由に既存 Domain を一括再編しない。
