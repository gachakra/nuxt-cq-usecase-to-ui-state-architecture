# Codex Multi-Agent 開発体制の定量計測

## 目的と方針

従来の **独立した Developer / Reviewer チャット**と、**Coordinator + Developer / Reviewer / Designer** の運用を比較し、導入による変化を把握します。

毎回の主観評価や手入力のスコアは採用しません。既存の Codex セッションログと GitHub の PR 履歴を**読み取って自動集計**します。計測のためのモデル呼び出しは行わないため、**集計処理自体による追加 AI 推論トークンは基本的に発生しません**。ただし、ローカル CPU / ディスクや GitHub API 通信の負荷はゼロではありません。AI に集計結果を分析させた場合、その推論は別途トークンを消費します。

この計測はアプリケーションの CQ UseCase ではなく開発運用の補助機能です。現時点では Developer / Reviewer / Designer の Workflow に計測用 Hook を挟まず、**必要なときにローカルコマンドを実行する方式**です。常時監視や自動スケジュールは設定していません。

**Independent Analyst の導入:** [Analyst運用契約](analyst.md) により、ユーザーから直接依頼されたAnalystが**計測準備・既存の非AI Collector実行・データ検証・比較分析・報告**を一貫して担当できる。これは既存Scriptの動作や非AI集計の境界を変えない。**Analyst自身のAI推論コストは収集・分析のOverheadとしてTargetと別計上し、実験比較に無断で混ぜない。** CoordinatorがAnalystを自動spawnすることも、常時実行するHookを追加することもない。

AnalystのTOML設定だけでは、別Sessionのログへのアクセス、Trial終了時のBefore/After自動取得、実効Quotaの分離は実現しない。手元のクライアントで既存Collectorを実行できるか確認し、取得できない場合はその不足と未計測の指標を報告する。

## 現在の実装とデータ元

| 項目 | 自動集計する内容 | データ元 |
|---|---|---|
| Token Usage | Input / Cached Input / Output / Reasoning Output、UTC日別・総計 | ローカル Codex JSONL |
| PR Lifecycle | 作成日時、マージ日時、マージまでの経過時間 | GitHub API |
| Review | Review 投稿回数、Reviewer 人数 | GitHub API |
| 修正活動 | Commit 数、最初の Review 以降の Commit 数 | GitHub API |
| コメント | PR 通常コメントの人間 / Bot 件数、役割別 Bot 活動 | GitHub API |
| CI | PR と関連付けられた実行の完了数・失敗数 | GitHub Actions API（取得可能な範囲） |

**測定しない／精度を保証しないこと：** レビュー指摘が正しい確率、重大な見逃し、実際の設計品質、実装者の純粋な作業時間、チャット内での人間の介入回数、個々の PR や専門 Agent に紐づく正確なトークン消費量。レビュー件数やコメント数は「活動量」であり、そのまま「レビュー品質」ではありません。

### Codex の集計上の注意

`scripts/codex-metrics.mjs` は `session_meta.payload.cwd` によって対象リポジトリのセッションを選び、`event_msg` / `token_count` の**累積値の差分**を集計します。全イベントの累積値を単純加算しません。Cached Input は Input の内数、Reasoning Output は Output の内数として扱い、二重計上しません。

同じ Session ID の重複はできる範囲で除外しますが、Fork / Archive、別の Working Tree、欠損ログ、非標準クライアントなどで不完全になる場合があります。Subagent ごとの利用量を正確に分割できる保証はありません。

## Codex 利用枠の使用率（5時間・週間）の後追い検証 — PR #72 / #75 実験の証跡

> **適用範囲（2026-10-29）:** これは [PR #75 の A〜G 比較](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75)で確立した**後追い集計の再現手順**である。Codex の正式な請求 Ledger、汎用的な全 Session の Quota 計測契約、すべての Desktop Client 対応を意味しない。現在の通常の `scripts/codex-metrics.mjs` にはこの利用枠集計を統合していない。今回は [#76 の Draft](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76)で方法・ローカル再現用 Script と Regression Test を保存し、正式な実行挙動は変えていない。

### なぜ Token と分けて測るか

Codex の**5時間枠・週間枠で実際に何 pp 消費したか**は、累積 Input / Cached Input / Output / Reasoning Output の Token 量だけから求められない。Quota の内部換算は公開 Ledger として提供されているわけではなく、試行 A〜G でも Total Input の微減が利用枠節約と一致しなかった。

Codex Local Session JSONL の `event_msg.payload.type = "token_count"` に含まれる `payload.rate_limits.primary/secondary` から、`window_minutes`、`used_percent`、`resets_at` と Event Timestamp を確認できる場合がある。**5時間は 300 minutes、週間は 10080 minutes** として分類し、`primary=5時間` とは決め打ちしない。記録形式は Client / Version / Plan によって変わる可能性がある。

- `used_percent` は**アカウント水準の使用率 Snapshot**。根拠なく Root / Subagent / Analyst へ割り振らない。
- 試行の**最初の Event → 最後の Event**の差（pp）は観測値。初回 Event が試行開始の直前ではないため、初期の消費を欠く可能性がある。開始前／終了後を採取できるなら別途記録する。
- 表示された整数%には丸め・反映の遅れがあるため、**1pp 未満の差は区別できない**。隣接試行間に 1pp の差が残る場合、勝手にどちらかへ配賦しない。
- リセット予定時刻 `resets_at` は**数秒揺れることがある**。数秒差だけで「実リセット」と決めない。逆に使用率の大幅低下、実際の予定時刻を跨ぐ Event、予定時刻の大きな変更があれば、**リセット／Event 順序／ログ不足の可能性**として差分確定を保留する。
- ログ値のみでは実リセットの有無を常に証明できない。A〜G ではユーザーが**各 Trial 途中の実リセットはなかった**と確認した。5時間枠の実リセットは C と D の間。後続の独立 Desktop レビュー2回は G 終了後で、試行中の他 Codex 利用もないとの確認がある。これらは**当該実験固有の追加証拠**。
- アカウントの別 Codex / Work 活動が時間帯に重なれば `used_percent` へ混入し得る。再現性が必要なら並行利用の有無、対象 Worktree / Child Session、Browser / Approval / User Intervention、Reset 時刻を別途記録する。

### 保存した再現用 Script と実行例

[スクリプト](../../scripts/codex_pr72_quota_reconstruct.py) は **PR #72 の A〜G 専用**。当時の Collector Snapshot の固定ペア名（`00-before.json` から `12-after-G.json` まで）を入力に、Before / After に新規登場した Session ID を**内部照合だけ**に使い、その Session の Local `rollout-*.jsonl` から **rate-limit metadata だけ**を抽出する。Session の全累積 Token 値を再集計するスクリプトではない。

```bash
# 作業ディレクトリは Repository Root。
# コマンド中の PATH は、手元にのみ存在する実験ディレクトリを指す。
python3 scripts/codex_pr72_quota_reconstruct.py --experiment-dir "/path/to/private/experiment"

# Codex Home が標準 ~/.codex ではない場合:
python3 scripts/codex_pr72_quota_reconstruct.py \
  --experiment-dir "/path/to/private/experiment" \
  --codex-home "/path/to/private/codex-home"

# ローカルの合成 Fixture だけで Python 標準ライブラリの Test を実施:
python3 -m unittest discover -s tests/scripts -p 'test_codex_pr72_quota_reconstruct.py'
```

入力 Snapshot / Raw JSONL / `auth.json` / 実験ディレクトリは **Repository に追加しない**。コマンドは標準 `CODEX_HOME` または `~/.codex/sessions/` の Session ログを利用する。Archive されたログが `archived_sessions/` にしかなければ現在の Script は未検出と警告する。欠損や異なる Client / Format に対して普遍的な網羅性は保証しない。

出力は実験ディレクトリ内の `quota-A-G-reconstructed.json` / `.md`。**会話・Prompt・Command・Session ID・絶対パス・認証情報を出力しない**設計だが、Activity Timestamp・Quota 残量や窓の Reset Metadata 自体も利用パターンを示すため、**公開前に人手で点検**する。今回の PR には**実ユーザー由来の Raw Log、Session ID、ローカルパス、タイムスタンプ付き個別結果、認証情報をコミットしない**。数値の総括は #75 の公開済み比較レポートを参照する。

この Script では、`resets_at` の60秒以内の揺れを今回の**探索的ヒューリスティック**として許容し、使用率の大幅低下や予定時刻の跨ぎがある場合は「曖昧／要確認」とする。**60秒は Codex の仕様で定義された閾値ではない**。仕様変更や別条件の実測に横展開する際は再検討すること。

### 運用・Analyst の区分（#76 の検討記録から #78 の役割導入へ）

#76 時点で検討したAnalystの独立性と測定分離は、#78の[Analyst運用契約](analyst.md)と`.codex/agents/analyst.toml`として**役割定義を追加**した。ただしCodex Clientでの実稼働・自動Before/After Snapshot・収集精度の検証は別であり、導入の費用対効果は未判定。

Analystは実験前の準備と非AI Collectorの設定、対象作業の前後の記録、事後集計・分析を担当する。**対象の実行Window中はAnalystの追加推論を原則避け**、収集自体は非AIの操作で行う。分析 Agent を同時稼働させた場合はアカウント水準 Quota の比較に交絡を記録する。

集計上は、対象実装・レビューの **work tokens**、Analyst の **analysis tokens**、両者合計の **end-to-end tokens** を区別する。Root / Child / Role の判定に証拠がない場合は推測で紐付けない。Quota pp の差は Token の比率で配分せず、分析実行前後の別時間帯 Snapshot と対象 Session の確認によって評価する。Analyst用Bot / Workflow / Coordinator自動Spawnは導入しない。

**採用判定は Quota だけでも Token だけでも行わない。** Review の再現可能な欠陥発見、検証 Scope、重大度、Browser retry / Approval、人の介入、Total Cost と併せて判断する。今回の A〜G は条件差が大きく、Root 短縮による**安定した利用枠節約は観測されなかった**。

### Target / Analyst / Account-wide の分離

| 区分 | 記録内容 | 帰属の境界 |
|---|---|---|
| Target | 固定したTrial / Session / Root Groupの観測Token、試行条件、品質・読込結果 | Session・時刻・明示Roleが確認できる範囲だけを算入 |
| Analyst overhead | 独立SessionのInput / Cached / Output / Reasoning Output、実行期間、Tool利用、分析・収集の手戻り | AnalystをTargetの削減効果へ含めない。Roleを名前や作業内容から断定しない |
| Other / Unattributed | 時間窓の重複活動、判別できないSession、欠損データ | 無理にTargetまたはAnalystへ割り当てない |
| Account-wide Quota | 5時間・週間の used_percent、reset、丸め、同時活動の有無 | **Token比率でTarget/Analyst/他Agentへ按分しない** |

TrialではBefore/After Snapshotの時間境界と固定SHAを記録し、同Sessionを後から再開したイベントを過去のTrialへ加えない。現在の`scripts/codex-metrics.mjs` は一般的な活動集計であり、固定TrialのSnapshot取得・開始終了自動トリガーの完全な代用ではない。後処理のAnalyst自身の推論をTargetの測定Windowから分ける必要がある。

**Analystの実測値を報告できるのは、当該ClientでRole / Sessionの識別とログアクセスを確認した範囲に限る。** Analyst独自の正確な利用枠原価を保証せず、TargetのQuotaへ分析時の消費を紛れ込ませない。詳細は[Analyst運用契約](analyst.md)。

## セッション別と Coordinator 導入前後の計測

従来の `codex.total` / `codex.by_day`（UTC）は互換維持する。新たに
`codex.sessions`（Session ごとの Usage / 明示 Role / Root ID / Parent ID）、
`codex.root_groups`（Root Thread 単位の既知の子を合算）、
`codex.by_local_day`（指定 Timezone における日付）、
`codex.comparison`（正確な時刻で baseline / pilot に分割）を出力する。

```bash
node scripts/codex-metrics.mjs --local-only \
  --since 2026-10-20 \
  --timezone Asia/Tokyo \
  --cutover-at 2026-10-25T00:00:00+09:00 \
  --output .codex-metrics/report.json

jq '{totals: .codex.total, comparison: .codex.comparison,
  top_groups: .codex.root_groups[:10],
  top_sessions: .codex.sessions[:10]}' .codex-metrics/report.json
```

`--cutover` は従来どおり **PR 作成日**の分類だけに使用する。
`--cutover-at` は **Codex 使用イベントの時刻**に適用する。運用を切り替えた正確な JST の日時を指定すること。`--timezone` は IANA Timezone 名で、日付の境界表示にのみ使う。

`session_meta.payload.id` が Thread ID、`session_id` が Root Thread ID に当たる場合があるので、同じ Root ID をもつ複数 Subagent を「重複」扱いしない。明示的な `parent_thread_id` / `source.subagent.thread_spawn` / `agent_role` だけを根拠として Role / Parent を表示する。Root の Role が記録されていなくても、Coordinator と推測で名付けない。Role がない場合は `null` のまま保持する。

Root ID が明示されない場合は、読み取り済み全 Session の immediate Parent 連鎖をたどり、確認できた Root にだけ帰属させる。Parent 不明・循環・継承先が欠損した場合は `root_session_id: null` として `codex.unattributed` に残す。基礎の Token 総計には含めるが、`comparison.*.observed_roots` の分母にも `tokens_per_observed_root` の分子にも含めない。`attributed_root_total` は既知 Root に帰属できる使用量のみを示す。

GitHub の詳細 API が部分失敗しても、既に取得済みの PR list の `created_at` / `merged_at` / `merged` / 経過時間は維持する。Phase の `merged_prs` は既知 Merge 実績、`elapsed_to_merge_sample_count` は中央値を計算可能なサンプル数として区別する。

Codex の内部 JSONL Schema は変更され得る。`subagent_history_start_ordinal` が記録されている場合は子にコピーされた親の過去イベントを集計から除外するが、過去の Fork / Archive やログ欠落でなお重複の可能性は残る。`inherited_history_possible`、`duplicate_session_files`、`skipped_inherited_events` を確認すること。Root Group 合計も請求上の正確な課金数量や各 PR の Token 単価ではない。

GitHub API の 502 / 503 / 504 は少数回だけ自動リトライする。403 / 429 は Rate Limit / 権限の可能性があるため盲目的にリトライしない。各 PR の Review / Comment / Commit 取得が最終的に失敗した場合、`github.failed_prs` に対象と理由を残し、行は `incomplete: true`、欠損数値は `null` として他の PR の集計を継続する。403 / 429 の場合は後続 PR へのリクエストも止め、未取得行を明示する。全体の `pulls` 取得失敗ではレポート全体を成功扱いしない。

## 実行方法（macOS ローカル）

**前提条件：** Node.js 22 以上、対象リポジトリを読み取れる認証済み GitHub CLI（`gh`）、アクセス可能な Codex セッションログ。

リポジトリのルートで実行します。

```bash
# 直近90日・最大40 PR と、対象 Repository の Codex セッションを集計
node scripts/codex-metrics.mjs --repo-dir "$PWD"

# 日付と件数を指定し、結果をローカル JSON に保存
node scripts/codex-metrics.mjs --since 2026-09-01 --limit 30 \
  --output .codex-metrics/report.json

# JSON を標準出力にも表示
node scripts/codex-metrics.mjs --since 2026-09-01 --json

# GitHub へ接続せず Codex のみ集計
node scripts/codex-metrics.mjs --local-only --json

# 実装の単体テスト
node --test scripts/tests/*.test.mjs
```

デフォルトでは現在の作業ディレクトリを対象とします。`--repo-dir` で別ディレクトリを指定でき、`--extra-repo-dir` を繰り返して別 Worktree を追加できます。`CODEX_HOME` が設定されていればそこを、それ以外では `~/.codex/sessions` と `~/.codex/archived_sessions` を参照します。

**比較計測時の対象 Directory に注意:** 調査対象 Session の `cwd` が通常の Repository 外の Codex Worktree / Clone を指す場合、その実際のパスを `--extra-repo-dir` で加える。Before / After は Collector の Revision と `--repo-dir` / `--extra-repo-dir` の集合を揃え、既存 Snapshot を上書きしない。後から対象 Directory を増やして再集計した JSON と、追加前の JSON の累積総計を単純差分比較しない。`matched_sessions` には期間内 Usage が 0 の Session も含まれるため、活動した Agent 数とは区別する。

`--output` を指定したときだけファイルへ保存します。`.codex-metrics/` は `.gitignore` 対象です。GitHub の履歴は実行ごとに再取得するため、毎 PR の手入力も、初期段階でのデータベース運用も不要です。

## 導入前と導入後の比較

実際に Coordinator 体制の運用を開始した日を、一度だけ `--cutover` で指定します。**PR #47 の作成日やマージ日を機械的に導入日とはしません。**

```bash
# YYYY-MM-DD を、実際の運用開始日へ置き換える
node scripts/codex-metrics.mjs \
  --since 2026-09-01 \
  --cutover YYYY-MM-DD \
  --output .codex-metrics/report.json
```

環境変数 `CODEX_METRICS_CUTOVER` でも指定できます。`--cutover` がなければ分類は `unclassified`、指定した場合は GitHub PR の**作成日**を基準に `baseline`（開始前）と `pilot`（開始以降）を集計します。切替日をまたいで継続した PR は両方式が混ざり得るため、単純に一方の成果とは断定できません。

Codex のトークンは**各イベントの UTC 日付**で集計します。現行実装では Session → PR → Role の完全な対応付けを保証していません。したがって「総トークン ÷ PR 数」を精密な PR 単価として扱ったり、特定 Agent のトークン削減率を断定したりしません。

数値の読み方：

- PR の経過時間には Draft 期間、待機・人間のレビュー待ちが含まれ、実作業時間とは異なる。
- Review 回数や Review 後の Commit は、手戻りの代理指標にはなるが、指摘の有効性は分からない。
- GitHub の人間コメント件数は、チャット上のユーザー介入回数の代わりにはならない。
- CI の関連付けやアクセス権が不足する場合は、CI 指標を取得できないことがある。期間別の `failed_ci_runs` は、対象 PR のいずれかで CI の取得状況が不明な場合 `null` とし、**観測できた失敗0件と混同しない**。
- `median_elapsed_to_merge_hours` はマージ済み PR の経過時間の中央値。偶数件では中央2値の平均を使用する。
- Baseline / Pilot は PR 規模・作業種別が異なるため、単純平均の差を因果的な改善率と断定しない。

## 時間帯別の観測活動と並列度（実装済み）

`codex.activity` に、既存 JSONL の Timestamp と累積 Token 差分を用いた **観測指標** を追加した。新しい Agent、外部サービス、常時収集 Hook は必要ない。

- `by_hour`：UTC で区切った1時間ごとの Root / Subagent / Other の Usage。各行の `start_at` は一意な UTC Timestamp、`local_start` は `--timezone` 指定の表示用時刻。同じ `local_start` が夏時間の切替時に重なる場合でも `start_at` で区別する。
- `by_5minute_bucket`：5分 Bucket ごとの Token Usage と、Usage Event が観測された distinct Session 数 (`observed_sessions`, `observed_root_sessions`, `observed_subagent_sessions`, `observed_other_sessions`)。Role や Root ID が不明な Session を推測で再分類せず、`fork` / `unknown` は `other` とする。
- `by_5minute_bucket[].by_root` / `by_hour[].by_root`：解決された Root Thread ごとの `root_session_id`、`total`、`by_kind`、`observed_sessions` と、各 Session の `id` / `kind` / `role` / `nickname` / `total`。親子関係の解決後に集計し、Root 不明は `root_session_id: null` のグループへ含める。両ビューの `total` と既存の合計指標は変わらない。
- `observed_active_minutes`：少なくとも1回 **正の Token 差分** が観測された5分 Bucket の数 × 5。Root / Subagent が同一 Bucket に存在しても時間を二重加算しない。
- `tokens_per_observed_active_hour`：Input / Cached Input / 非 Cached Input / Output / Reasoning Output を観測活動 Bucket の合計時間で割った参考値。`observed_active_minutes === 0` なら `null`。
- `first_activity_at` / `last_activity_at` および最多観測 Session 数も出力する。

```bash
node scripts/codex-metrics.mjs --local-only \
  --since 2026-10-20 --timezone Asia/Tokyo \
  --cutover-at '2026-10-25T00:00:00+09:00' \
  --output .codex-metrics/report.json

# 時間帯別 Root / Subagent Input（Cached は Input の内数）
jq '[.codex.activity.by_hour[] | {
  utc: .start_at, local: .local_start,
  root: .by_kind.root.input_tokens,
  subagent: .by_kind.subagent.input_tokens,
  other: .by_kind.other.input_tokens,
  observed_sessions
}]' .codex-metrics/report.json

# 観測時間・最多活動数・観測活動時間あたりの使用量
jq '.codex.activity | {
  observed_active_minutes, peak_observed_sessions_in_bucket,
  peak_observed_subagent_sessions_in_bucket,
  tokens_per_observed_active_hour
}' .codex-metrics/report.json
```

### 直近30分の Root Thread 別確認

レポートの計測期間が直近30分を含むよう、先に Collector を再実行する。`--local-only` なので GitHub API は呼び出さず、ログ中の Prompt / Tool Result は出力しない。

```bash
node scripts/codex-metrics.mjs --local-only \
  --since 2026-10-26 --timezone Asia/Tokyo \
  --output .codex-metrics/latest.json

jq '
  [.codex.activity.by_5minute_bucket[]
   | select(
       ((.start_at | sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601) + 300)
       > (now - 1800)
     )
   | .by_root[]
  ]
  | group_by(.root_session_id)
  | map({
      root_session_id: .[0].root_session_id,
      input: (map(.total.input_tokens) | add),
      cached: (map(.total.cached_input_tokens) | add),
      output: (map(.total.output_tokens) | add)
    })
  | sort_by(.input) | reverse
' .codex-metrics/latest.json
```

個別 Agent の内訳は `jq '[.codex.activity.by_5minute_bucket[] | {time: .local_start, roots: [.by_root[] | {root_session_id, sessions}]}]' .codex-metrics/latest.json` で参照できる。

この時間窓は UTC 基準の5分 Bucket 単位であり、Bucket の終端が30分窓の開始時刻より後なら対象に含める。このため境界にかかる Bucket の**全使用量**が集計され、正確な30分間だけの使用量ではない。期間をまたぐ Session の `first_usage_at` / `last_usage_at` はこの窓内での活動時間ではない。**Codex 画面の「Reviewer followup」はタスクの表示名である可能性があり、`role: null` の Session を自動で Reviewer に置き換えない**。Session ID と時間帯を照合して確認する。Root 単位の集計ができても、利用枠の課金換算や正確な Task / PR 帰属は引き続き保証しない。

**計測上の限界**：Usage Event の発生点しか観測できない。同じ5分 Bucket に複数 Session が現れても実際のモデル実行が同時進行したとは言えず、人間の稼働時間やモデル処理時間も分からない。短い活動を Bucket 全幅とみなす過大評価や、Event が記録されない処理中・待機中の過小評価があり、`tokens_per_observed_active_hour` は請求・利用枠の速度や真の生産性ではない。5分 Bucket は UTC に固定しており、タイムゾーンによっては1時間の境界が現地時刻の正時と一致しない。既存 Collector の Fork / Archive・欠損ログ・履歴継承による集計上の限界も引き継ぐ。

**評価単位** は Root と関連 Subagent の総消費量であり、個々の Agent の Token Usage 増加をそのまま非効率とみなさない。現行の Task / PR への Token 帰属は依然保証されず、`Selected model is at capacity` の頻度・原因もこの測定では明らかにできない。

## 費用・プライバシー・導入上の制限

この最小構成では追加の npm パッケージ、外部の有料監視サービス、OTel サーバー、AI による自動ラベリングは必要ありません。GitHub CLI は認証済み API を**読み取り専用**で使用します。

生の Prompt、ツール結果、GitHub App Private Key はレポートに含めず、セッションログ自体をアップロードしません。ただし、レポートの PR タイトルなどにも非公開情報が含まれる可能性があるため、集計結果はまずローカルで管理し、公開前に内容を確認してください。

Codex の OpenTelemetry は**現段階では不要**です。後から有効にする場合、利用する Codex クライアントと設定スコープを確認してください。少なくともこのプロジェクトの `.codex/config.toml` に計測設定を置いたからといって、必ず全 Session のテレメトリーが取得できるとは見なしません。

### 導入後に確認すべきこと

最初の複数 PR で、ログが存在するか、GitHub の過去データが取得できるか、Subagent Thread がどのように記録されるかを確認します。必要になって初めて、Agent / PR 相関、スケジューリング、ダッシュボードを検討します。**測定のために本来の実装とレビューを遅くしないこと**を優先します。

関連文書：[Multi-Agent 運用](codex-orchestration.md) / [Bot 移行](codex-github-app-migration.md)。
