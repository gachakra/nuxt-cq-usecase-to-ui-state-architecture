# GitHub App / Bot の設定と移行記録

## 現行経路

本節の現行契約は [Publication Security](publication-security.md) と併読する。後半の PR #55 等の実測記録は当時の仕様であり、現行の Secret 名・任意 Ref の許可・特権実行の可否を表すものではない。

PR #47 で Developer App の `dev → develop` リネーム互換と独立した Designer App を導入し、PR #55 で Coordinator から役割別に実操作を委譲して検証した。この revision では旧 `.github/workflows/cdx-dev.yml` / `scripts/cdx-dev*.sh`、`CDX_DEV_*` fallback、実操作での旧 slug 受け入れを廃止している。main への反映には最終レビューとユーザーのマージ判断を必要とする。

| 役割 | App / Bot | Workflow / helper | Actions Variable / Secret |
|---|---|---|---|
| Developer | `gachakra-cdx-develop[bot]` | `cdx-develop.yml` / `scripts/cdx-develop*.sh` | `CDX_DEVELOP_CLIENT_ID` / `CDX_DEVELOP_PRIVILEGED_PRIVATE_KEY_V1` |
| Designer | `gachakra-cdx-design[bot]` | `cdx-design.yml` / `scripts/cdx-design*.sh` | `CDX_DESIGN_CLIENT_ID` / `CDX_DESIGN_PRIVILEGED_PRIVATE_KEY_V1` |
| Reviewer | `gachakra-cdx-review[bot]` | `cdx-review.yml` / `scripts/cdx-review*.sh` | `CDX_REVIEW_CLIENT_ID` / `CDX_REVIEW_PRIVILEGED_PRIVATE_KEY_V1` |

App Installation の対象は Owner が管理する。Client ID は Actions Variable、PEM は Role 専用の保護 Environment Secret にのみ登録する。Nu / Ne の移行と旧 Key 撤去、保護設定の実効性確認を終えるまで新 Key を登録しない。Private Key / installation token は Actions 内だけで扱い、Agent の prompt、通常ファイル、コメント、log、artifact へ渡さない。PR #55 の設定確認では登録名だけを参照し、Secret 値は取得していない。

過去の Developer App リネームは、同じ Client ID / Private Key を新設定名へ登録する手順だった。今回の Security 移行は旧 Workflow のアクセスを失効させるため別途 Key 移行を行う。旧 App を作り直したり、この Cleanup のために App permission を追加したりしない。

## 操作と権限の境界

Commit / Push は対象 PR ごとの明示的なユーザー許可を必要とし、専用 helper → workflow_dispatch → Actions の App token を通す。main / master への直接公開、個人 token や別 Bot による失敗の迂回、Merge、APPROVE、REQUEST_CHANGES、任意 API 書き込みを追加しない。

PR 管理 token は `Pull requests: write` を持ち、既存 App permission の範囲内で次のように Contents 権限を限定する。

| named operation | Contents scope | 理由 |
|---|---|---|
| `create` | read | PR 作成 API 自体が head / base の refs を参照する |
| `ready-for-review` / `convert-to-draft` | write | GitHub が他 author の PR の stage 変更にも Repository write を要求する |
| `update-title` / `update-body` / `close` / `reopen` | 指定しない | PR 管理権限で実行する |

非 Secret input の検証は token 発行前にも実行する。create 前の head SHA の GET だけは checkout 用 job token を使い、PR mutation は App token が所有する。create の App token から Contents read を外すと、branch GET が成功しても POST が失敗する。

既存 PR の操作では current Repository、明示 PR number、head / base Repository、expected head ref / SHA を検証する。helper は双方の selector を渡す。Commit / Push は source SHA、target の current head、最新 base との ancestry を検証し、force push しない。最新 main の取込みは `--merge-main-sha`、解決済み tree、順序付き二親を検証する専用経路を使う。

Developer / Designer の特権 Infrastructure の変更は拒否する。Designer の既存 `scripts/` 制限も維持する。rename 元、削除、正当な main 継承を含む詳細は [Publication Security](publication-security.md) に従う。UI / Application の責務分離やレビューをこの guard で代替しない。

## 大きな差分の Bot 転送

`workflow_dispatch` の inputs は合計65,535文字までであり、単純に helper の文字数閾値を増やすことはできない。Develop / Design の公開 helper は、gzip + Base64 が55,000文字以内かつ PR 本文や JSON エスケープを含む入力全体が安全上限（60,000 UTF-8 bytes）以内の場合、従来どおり Workflow input に渡す。いずれかが超える場合は、認証済みのローカル `gh` が `Contents: write` を使用して**参照を持たない Git Blob**へ圧縮データを保存し、`patch_blob_sha` のみを Dispatch する。両経路は排他的とし、Workflow は GitHub App token で同じ Repository の Blob を読み戻す。Blob 方式でもメタデータだけで安全上限を超える場合は、アップロード前に明示的に拒否する。Git の Binary Patch は一時ファイルにそのまま保存して圧縮し、末尾の空行を含むバイト列を保持する。

Patch のサイズ計測と最終 dispatch では gzip + Base64 を外部 Process の argv に載せず、JSON 標準入力を用いる。検査済み Patch の SHA-256 を Workflow で照合する。55,000文字超では Inline payload の計測を省略し、55,000文字以内では標準入力で渡して JSON の総量を測る。これにより OS の引数サイズ制限が Blob の閾値回避を妨げない。

Blob は Commit / Branch / PR には直接紐付かず、ユーザー Token による Commit / Push を意味しない。最終的な Git の公開、identity、Branch / SHA / ancestry 検査、Designer の保護パス検査は従来どおり Bot Workflow の責務である。ただし**転送用 Git Blob の作成自体はユーザー認証による GitHub 書き込み**である。ローカル `gh` の Repository Contents write 権限が必要であり、GitHub API に残る未参照 Blob の即時削除や保存期間は保証しない。Secret や個人情報を含む patch は、この方式でも送信してはならない。

大型差分でも単一の Bot Commit を作成できるようにするもので、別途データのファイル分割や複数 Workflow Run での結合は行わない。GitHub Blob GET の上限（100 MB）など GitHub 側の API 制限は引き続き適用される。

## Workflow revision を選ぶ

特権 Workflow は保護された `main` に限定し、Helper の `--ref main` は省略可能。公開先 Branch や expected head ref / SHA とは別の指定であり、未 merge Workflow の検証は Credential-free CI で行う。

Design Review は `scripts/cdx-design-review.sh <PR> --ref main` で COMMENT を投稿できる。省略時は main。`--review-id` による編集と stdin の本文も使用できる。この Review 経路には workflow 側の expected HEAD SHA selector はないため、同一 Branch の書き込みを直列にし、投稿前後の HEAD と実際の review の commit_id を照合する。PR 管理の SHA guard と同じ保証とは扱わない。

Develop / Design の identity-only dispatch は `operation=verify-identity`、Review は `surface=verify-identity` と対象 PR number を使用する。通常 PR CI は App Key を使用しない。特権検証は移行後にのみ行う。

## PR #55 で実際に確認した操作

2026-10-26 JST の検証記録。Dispatch の受理だけで成功とせず、Run の完了と GitHub の Commit / PR / Review / event を照合した。

| 操作 | 結果と証拠 |
|---|---|
| Develop Commit / Push、PR Branch 版 Workflow | [Run 40208766801](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40208766801)。Commit `4ec77aaa` の author / committer が Develop Bot |
| Develop PR #55 タイトル更新 | [Run 40208814431](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40208814431)。expected ref / SHA を指定し、renamed event の actor を照合 |
| Develop 新規 Draft PR 作成 | [Run 40209527888](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209527888)。使い捨て [PR #56](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/56) の REST author が Develop Bot、head / SHA / base / 本文が一致 |
| Develop 使い捨て PR Close | [Run 40209606291](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209606291)。#56 は未 merge で closed、closed event の actor は Develop Bot。Branch は削除しない |
| Design CSS コメントのみの Commit / Push | [Run 40209055344](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209055344)。Commit `04fd32d3` の author / committer は Design Bot |
| Design COMMENT Review | [Run 40209234369](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209234369)、[Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/55#pullrequestreview-5644011554)。Design Bot、COMMENTED、本文と commit_id `04fd32d3` が一致 |
| Designer 保護パス拒否 | [Run 40209150573](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209150573)。一時 marker を exit 65 で拒否、Commit / Push は実行されず HEAD 不変。marker は除去し、実際の保護ファイルは変更していない |
| 旧 fallback 削除後の Develop identity | [PR 起動 Run 40210153595](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40210153595)。`CDX_DEVELOP_*` のみを使う `verify-develop-bot` が成功 |

PR #55 自体の作成者は個人アカウントであり、新規 PR 作成の証拠には数えない。新規作成は #56 で別に確認した。通常コメントは PR #45 で両 Bot を確認済みとのユーザー報告に基づき、今回は繰り返していない。

### 発見した失敗と対処

- [初回 Run 40208457450](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40208457450) は、Workflow ref と公開先が同じときに Checkout 済み Branch を再作成して失敗した。両 Workflow に source SHA が一致する local branch の再利用を追加し、実 Git による回帰テストと上記の再実行で確認した。
- [Draft 作成 Run 40209036724](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209036724) は `422: not all refs are readable` で失敗し、PR は作成されなかった。create の App token に Contents read を限定付与し、同じ named create 経路で #56 の作成に成功した。個人 token や別の PR 作成経路で代替していない。
- [Cleanup 初回 Run 40209833348](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209833348) は、作業中に外部で main が進んだことを ancestry guard が検出して停止した。#48 の文書変更だけであることを確認し、[Run 40209965871](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/actions/runs/40209965871) で最新 main `5babf11c` を Bot の二親 Commit `99723541` に取り込んだ。正確な親 / tree と Cleanup 内容保持を確認してから再実行した。main へ直接書き込んでいない。
- Develop に存在しない `verify-identity` の dispatch は 422 で受理されず、Run / mutation は発生しなかった。新しい operation は追加せず、既存の PR 起動 identity job と専用公開経路を確認した。

## 旧経路の依存確認と管理者の後処理

監査時点の手動 PR は #55、#48、#27、#23。#48 は作業中に merge され、残る #27 / #23 は文書変更で、旧 Workflow / helper への実装依存は見つからなかった。他の進行中 PR は Dependabot の依存更新だった。旧 `cdx-dev` の直近 dispatch 群は完了済みで、旧 Developer セッションの最後の公開は既に閉じた #45 で完了していた。進行中の Reviewer 作業は `cdx-review` を使用していた。

過去のセッションを再開する場合は、最新 Remote、`AGENTS.md`、現在の専用 helper を読み直す。過去の許可を別 PR へ持ち越さず、古い checkout / workflow revision の `cdx-dev*` を復活させない。過去の Bot actor `gachakra-cdx-dev[bot]` の識別は `codex-metrics.mjs` の履歴集計にだけ残しており、現在の公開認可には使わない。

`CDX_DEV_CLIENT_ID` / `CDX_DEV_PRIVATE_KEY` の Actions 設定自体は、この PR の作業では削除していない。管理者は次の順序で廃止する。

1. 最終レビューとユーザー確認を経て Cleanup が main に反映されたことを確認する。
2. 旧 revision を使う実行中 Job がなく、再開セッションも現行経路へ切り替わったことを確認する。
3. 新設定名だけを使う identity / 公開操作の成功を確認し、旧 Actions Variable / Secret を管理画面で削除する。Secret 値を Agent へ渡さない。

Branch protection の required-check API と ruleset API はアカウントプランの制限による HTTP 403 で取得できなかった。旧 `verify-dev-bot` を必須 check にしていないことを確認済みとは扱わず、管理者はマージ前に設定を確認する。旧 check が指定されている場合は現行 check へ切り替える。

## 検証の限界

今回の Design 新規 PR 作成や Ready / Draft / Reopen の全 lifecycle を実操作済みとは扱わない。PR 管理、token scope、task association、stale HEAD、merged PR 拒否、main 取込みの二親 / tree、Designer の rename / deletion guard は関連ローカルテストで維持する。

一時 CSS は未 import のコメントだけで、Browser の画面検証は実施していない。テスト用の文書 / CSS は最終 PR 差分に含めていない。Subagent Thread の複数 PR をまたぐ継続、クライアント別 Browser / Tool 提供、効果測定の有効性は別の未検証事項として残す。Reviewer の読み取り専用指示を、親と異なる OS Sandbox が成立した証拠にしない。

関連文書：[Multi-Agent 運用](codex-orchestration.md) / [Agent 文書の入口](README.md) / [効果測定](codex-metrics.md)。
