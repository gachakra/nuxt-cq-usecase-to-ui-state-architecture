# Codex Multi-Agent 開発体制の定量計測

## 目的と方針

従来の **独立した Developer / Reviewer チャット**と、**Coordinator + Developer / Reviewer / Designer** の運用を比較し、導入による変化を把握します。

毎回の主観評価や手入力のスコアは採用しません。既存の Codex セッションログと GitHub の PR 履歴を**読み取って自動集計**します。計測のためのモデル呼び出しは行わないため、**集計処理自体による追加 AI 推論トークンは基本的に発生しません**。ただし、ローカル CPU / ディスクや GitHub API 通信の負荷はゼロではありません。AI に集計結果を分析させた場合、その推論は別途トークンを消費します。

この計測はアプリケーションの CQ UseCase ではなく開発運用の補助機能です。現時点では Developer / Reviewer / Designer の Workflow に計測用 Hook を挟まず、**必要なときにローカルコマンドを実行する方式**です。常時監視や自動スケジュールは設定していません。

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

## 今後の計測機能候補：活動時間と並列度（未実装）

導入後の短い作業時間に対して総 Token Usage が増加した場合、日別総量だけでは「いつ・どの程度の Session が活動し、どれだけ消費したか」を切り分けられない。まず既存の Codex JSONL の Timestamp / Token 差分から、次の **観測値** を追加できるか検討する。

1. **時間帯別の Root / Subagent Token Usage**：Usage Event の Timestamp と累積値の差分から、指定した Timezone・時間帯に Token を割り当てる。Root / Subagent の分類は明示的な記録に基づき、不明なものを恣意的に Coordinator や Subagent へ割り当てない。
2. **観測された並列活動 Session 数**：一定の時間 Bucket（例：5分）ごとに、Usage Event が観測された異なる Session 数を数える。Root / Subagent の内訳や最多活動数を比較できるが、同一 Bucket に複数 Session が現れても **実際にモデル実行が同時進行した証拠ではない**。
3. **観測活動時間あたりの Token Usage**：期間内に何らかの Usage Event が記録された時間 Bucket の和集合を、活動が観測された時間の代理指標とする。Root と Subagent が同一時間帯に活動しても時間を二重加算しない。最初／最後の観測時刻も参考情報として示す。

これらは **人間の稼働時間、モデルの正確な処理時間、実際の並列実行数** を測定するものではない。Event 間の待機や実行中の空白は観測できず、Bucket 幅・ログ欠損・Session の継承履歴によって結果が変わる。特に短い活動を Bucket 全幅の稼働とみなす過大評価に注意し、計測方式・分母・欠損範囲を結果に併記する。

比較は個別 Subagent の使用量だけでなく、**Root＋関連 Subagent の合計**を基本とする。ただし現行 Collector は Task / PR 単位の正確な帰属を保証しないため、まずログ実例と再現テストで実現可能性を検証し、指標が運用判断に役立つ場合だけ実装する。常時収集 Hook、別 Agent、外部監視基盤を先行導入しない。また、これらの値から `Selected model is at capacity` の発生原因や利用制限への影響を断定しない。

## 費用・プライバシー・導入上の制限

この最小構成では追加の npm パッケージ、外部の有料監視サービス、OTel サーバー、AI による自動ラベリングは必要ありません。GitHub CLI は認証済み API を**読み取り専用**で使用します。

生の Prompt、ツール結果、GitHub App Private Key はレポートに含めず、セッションログ自体をアップロードしません。ただし、レポートの PR タイトルなどにも非公開情報が含まれる可能性があるため、集計結果はまずローカルで管理し、公開前に内容を確認してください。

Codex の OpenTelemetry は**現段階では不要**です。後から有効にする場合、利用する Codex クライアントと設定スコープを確認してください。少なくともこのプロジェクトの `.codex/config.toml` に計測設定を置いたからといって、必ず全 Session のテレメトリーが取得できるとは見なしません。

### 導入後に確認すべきこと

最初の複数 PR で、ログが存在するか、GitHub の過去データが取得できるか、Subagent Thread がどのように記録されるかを確認します。必要になって初めて、Agent / PR 相関、スケジューリング、ダッシュボードを検討します。**測定のために本来の実装とレビューを遅くしないこと**を優先します。

関連文書：[Multi-Agent 運用](codex-orchestration.md) / [Bot 移行](codex-github-app-migration.md)。
