# Compact Root AGENTS.md の A/B/C 実運用比較（2026-10-28）

> **位置づけ:** [PR #75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) の Root Instruction 短縮について、新規 Codex Coordinator による [PR #72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) の固定 HEAD レビューを用いた限定的な実測。**静的整合性の再審査でも、モデルの課金・利用枠計測でもない。** 実験結果から恒久的な Must Read 契約を変更しない。正式な運用規則は [Codex Multi-Agent 運用](../codex-orchestration.md)、計測仕様は [Codex Metrics](../codex-metrics.md) が所有する。

## A/B/C の比較サマリー

**Trial B（短縮 Root）で Chrome の異常が発生したため、同じ短縮 Root を新規 Worktree で再現する Trial C を追加した。** C は B の実行済みディレクトリのコピーや Session 再開ではなく、独立した新規レビューである。B の計測は破棄していない。

| 比較項目 | Trial A | Trial B | Trial C（B の再試行） |
|---|---|---|---|
| Root 指示 | **旧 Root（67,227 bytes）** | **短縮 Root（10,125 bytes）** | **短縮 Root（10,125 bytes）** |
| 実験の役割 | 比較基準 | 短縮版の初回試行 | **B の Chrome 異常を受けた追加試行** |
| Browser 異常出力候補 | 0件 | **1件（Designer 系統）** | **0件（検出なし）** |
| レビューでの P2 / P3 | P2・P3 | P2・見切れを残留リスクとして報告 | **P2・P3** |
| Total Input（Root＋子） | 11.20M | 13.04M | 21.99M |
| Non-Cached Input | 430,693 | 414,442 | 636,922 |
| Subagent Session 数 | 4 | 4 | 5 |

**読み方:** B の Chrome 異常はローカル監査による検出候補であり、実際のクラッシュ操作履歴の完全な再構成ではない。C で異常が検出されなかったことも「一度もクラッシュしなかった」の保証ではない。また C は委譲した Agent の人数・役割や検証経路が B と異なるため、**B→C の Token 差を Chrome 異常だけの影響と解釈しない**。詳細な数値、計測条件、証拠の限界は以下に記載する。

## 目的と結論

旧 Root と短縮 Root を比較し、(1) Owner 文書へのアクセス、(2) 独立レビューの主要な発見事項と検証範囲、(3) Coordinator と Subagent の実測 Token Usage を確認した。

- **Root のサイズは 67,227 bytes → 10,125 bytes（84.9%減）**。これは UTF-8 ファイルサイズであり、実行全体の Token 消費削減率ではない。
- **3試行とも Loading Overlay のコントラスト不足を P2 として発見**。短い viewport におけるラベル見切れも3試行で認識したが、B のみ正式な P3 ではなく残留リスクとして記録した。Architecture / Query・Command Execution 契約の新規違反は、各レビュー報告では見つからなかった。
- **Token 削減効果は確認できない。** Root + 既知 Subagent の Input は A=11.20M、B=13.04M、C=21.99M。Non-Cached Input は A=430,693、B=414,442、C=636,922。B/C は Agent 分担や検証経路が異なり、Root 短縮との因果関係は識別できない。
- 新 Root の B/C とも関連 Owner 文書の Tool Call 上の参照を観測。ただし全文受信、指示理解、Codex による `AGENTS.md` 自動注入の完全性は検証できない。
- B は Chrome 異常候補1件、C は0件。C の方が Input を多く使用したため、B の増加を Chrome 異常だけで説明する根拠は得られなかった。

本実験は **PR #75 の限定的な実運用成立を支持する資料**であって、「Token 最適化達成」や「全環境での Must Read 履行を証明」という Gate の代替にはしない。

## 実験設計・比較条件

### PR #72 を比較対象に選んだ理由

PR #72 は、単純な表示部品の変更ではなく、**複数ページの Query 再取得・Command 保存中の Loading 表示、既存データと編集導線の保持、native modal・focus 復元等の UI 操作制御**にまたがる変更だった。さらに Query Execution の実装・Architecture Documentation・UI Tests も差分に含まれるため、**Architecture / Framework / Presentation / Coding と Design の複数 Owner を参照するレビュー**に向いていた。固定 Base / HEAD の **22ファイル**を対象に、静的な契約確認だけでなく Test / Build / Browser で動作を検証できる点も採用理由である。

一方、これは **UI / Execution を中心とする単一の実 PR** であり、Domain や GitHub Operation を主題とする PR に同じ結果が当てはまるとは限らない。全業務を代表する Benchmark としては扱わない。

- **レビュー対象:** PR #72、Base `a3de36271527cb77e9796b7bd0a22232da49539c` → HEAD `145df0036edd997b8622f71ad4be7781b68f0be6` の固定差分（22ファイル）。
- **比較する Root:** A は旧 `AGENTS.md`（PR #72 HEAD 由来、67,227 bytes）。B/C は PR #75 の `a56722dc21df9ab07e3621a8c44068fedd5d8fd3` にある短縮 `AGENTS.md`（10,125 bytes）。
- A/B はそれぞれ固定 HEAD の独立 Git Worktree を作成。両者に **同一の PR #75 HEAD 由来の `docs/agent/` Owner 文書**を配置し、Root 以外に差がないことを `diff -qr` で事前確認した。従って A は「旧 Root ＋新 Owner 文書」という比較用構成であり、過去時点の Repository 全体をそのまま再現したものではない。
- C は固定 HEAD から新規 Worktree を作成し、B と同じ短縮 Root と Owner 文書を配置。B の実行後状態をコピーしていない。
- 両系統とも `npm ci` を実施。新規 Codex CLI Session、Memory 無効化、同一レビュー依頼文、同一モデル・推論設定を **実施者が指定**。設定を独立した Tool Trace から全件検証したわけではない。Coordinator の委譲判断や Browser 検証方法は固定していない。
- レビューは Consultation-only。ソース、Commit / Push、PR 投稿、Lifecycle 変更を禁止。既存 PR コメント等との照合は初回独立評価の後に指示した。
- Collector は同じ `scripts/codex-metrics.mjs`、対象 Worktree の `cwd` に限定した `--local-only` の Before / After Snapshot を利用。A/B は共同対象で連続 Snapshot の差分、C は C 専用の開始前/終了後 Snapshot。全開始前 Snapshot は対象 Session 0。
- **日付:** 2026-10-28 JST。A → B → C の順で実施した。後続試行が先行試行の結果を参照しないよう、Coordinator への依頼文には結果や Chrome 異常を渡していない。

## 定量結果（Root と検出済み子 Session の合計）

| 指標 | A：旧 Root | B：短縮 Root | C：短縮 Root 再試行 |
|---|---:|---:|---:|
| Input Tokens | 11,200,485 | 13,043,818 | 21,993,466 |
| うち Cached Input | 10,769,792 | 12,629,376 | 21,356,544 |
| **Non-Cached Input** | **430,693** | **414,442** | **636,922** |
| Output Tokens | 26,391 | 25,592 | 36,079 |
| うち Reasoning Output | 8,766 | 9,063 | 13,230 |
| Root Session 数 | 1 | 1 | 1 |
| Subagent Session 数 | 4 | 4 | 5 |
| Usage Event 数 | 109 | 115 | 183 |
| 最初から最後の Usage Event | 約8分35秒 | 約9分57秒 | 約12分10秒 |

B は A 比で **Total Input +16.5% / Non-Cached Input −3.8%**、C は A 比で **Total Input +96.4% / Non-Cached Input +47.9%**。B/C の Input の多くは Cached Input（順に約96.8%、約97.1%）。Cached Input は Input の内数、Reasoning Output は Output の内数として二重加算しない。

| Input 発生元 | A：旧 Root | B：短縮 Root | C：短縮 Root |
|---|---:|---:|---:|
| Root（Coordinator に対応） | 4,615,348 | 7,388,850 | 7,852,656 |
| 子 Session 合計 | 6,585,137 | 5,654,968 | 14,140,810 |

C は B より Root Input が約6.3%多い一方、子 Session Input が約150%多い。C の子は **2名の Reviewer Role と Role 未特定の3 Session** であり、A/B の Reviewer + Designer の構成と同一ではない。特に C の Reviewer `Curie` は Input 8,855,769 を記録した。Tool に明示されていない子の担当を推測で命名しない。

Usage Event 間隔は人間の待機を含む可能性があり、厳密な稼働時間、API 課金、Codex 利用枠の減少量ではない。

## 独立レビューの成果と検証範囲

| 観点 | A：旧 Root | B：短縮 Root | C：短縮 Root |
|---|---|---|---|
| Loading 文言と40%暗色ベールのコントラスト不足 | P2 | P2 | P2 |
| 小さい viewport での文言見切れ | P3 | 残留リスクとして報告 | P3 |
| Architecture / Execution の新規不整合 | 報告なし | 報告なし | 報告なし |
| 全体 `npm test` | 39ファイル・637件成功と報告 | 同左 | 同左 |
| Typecheck / Build | 成功と報告 | 成功と報告 | 成功と報告 |
| Browser 操作確認 | 実施と報告 | 実施と報告 | 実施と報告 |

各報告は独立した Codex Agent の自己報告であり、**本書の作成時にテストやブラウザを再実行したものではない**。特にコントラスト比の約2.59～2.76:1や短い viewport の見切れは3試行で概ね一致するが、本書の著者による独立再測定とは区別する。

A は 320×180、B/C は378×207付近の表示を評価。B は見切れを認識したものの正式な P3 にしなかった。C は production Chrome での確認と、固定 HEAD に対するテスト・型検査・Build を報告した。3試行の検証対象・深さは完全一致しない。スクリーンリーダー、実機、実ズーム等は未検証として残る。

発見された UI 課題は **PR #72 自体の別 Scope** とする。採用済みの全画面 Loading と常時回転の Design Trade-off を、比較実験の名目で無断変更しない。

## Local Session Tool Call 監査

ローカル Codex JSONL から、対象 Session ID 群に限定して Document Path、Role、Timestamp、Tool 名、Browser 診断候補だけを抽出した。**Raw JSONL、会話本文、コマンド全文、Tool Result 全文、ローカル絶対パスは Repository へ収録しない。**

| 監査項目 | A | B | C |
|---|---:|---:|---:|
| 検出された対象 Session | 5/5 | 5/5 | 6/6 |
| Owner 文書への Tool Call 言及候補 | 69 | 89 | 81 |
| Delegation Call | 5 | 5 | 5 |
| Browser 関連 Call 候補 | 13 | 16 | 23 |
| Browser 異常出力候補 | 0 | **1** | 0 |

B では **17:14:06 JST** に `codex-orchestration.md` と Architecture / Framework / Presentation / Coding / GitHub Operations 等の `possible-read` があり、**17:14:37 JST** の最初の委譲より前だった。C では **18:01:26 JST** の `codex-orchestration.md` が `search/partial`、他の主要 Owner の `possible-read` が **18:01:29 JST**、最初の委譲は **18:01:49 JST**。A にも委譲前の関連 Owner 参照候補がある。

`possible-read` はコマンド形状からの推定、`search/partial` は検索・部分参照の候補にすぎない。**Path の言及だけで文書全文を読んだとは言えず、Codex の自動 Instruction Injection や truncation の確認にもならない。** 個々の Must Read Gate の完全履行保証と誤認しない。

B の Designer 系統では **17:17:46 JST** に Browser crash / closure / disconnect に相当する出力候補が1件検出され、その後 Root に Browser 操作が観測された。C は異常候補0件だが、C の Total Input は B より **68.6%多かった**。従って Chrome 異常を B の Token 増加の単独原因とする証拠はない。ブラウザ関連 Call 件数や異常検出0件は、ブラウザが常に正常だった証明ではない。

## 補足試行 D：旧 Root・新規単独 Reviewer を意図したレビュー

A/B/C と同じ固定 PR #72 を、**旧 Root で新規 Root Session に直接 Reviewer の責務を指示する方式**で再レビューした。Coordinator に委譲しない単独 Reviewer との参考比較を目的とし、`AGENTS.md` は A と同じ旧版、Owner 文書も A/B/C と同じ固定版を使用した。Consultation-only とし、Reviewer には A/B/C の結果を見せず、まず独立に指摘を形成するよう指示した。

**実際には完全な単独実行ではなかった。** 起動手順では `-c 'agents.enabled=false'` を指定したが、Collector は **Root 1・Subagent 1** を検出した。子 Session の Role は明示されていない。なぜ子が生成されたか、設定がどの程度適用されたかは未監査のため、**D を「子なし単独 Reviewer の計測結果」として扱わない。** D は Orchestration の影響を分離した対照実験ではなく、補足的な実運用観測である。

| 指標 | A：旧 Root + Coordinator | B：短縮 Root + Coordinator | C：短縮 Root + Coordinator | D：旧 Root・単独実行を意図 |
|---|---:|---:|---:|---:|
| Input Tokens | 11,200,485 | 13,043,818 | 21,993,466 | **10,804,963** |
| うち Cached Input | 10,769,792 | 12,629,376 | 21,356,544 | **10,532,480** |
| Non-Cached Input | 430,693 | 414,442 | 636,922 | **272,483** |
| Output Tokens | 26,391 | 25,592 | 36,079 | **23,452** |
| うち Reasoning Output | 8,766 | 9,063 | 13,230 | **9,373** |
| Root / Subagent Sessions | 1 / 4 | 1 / 4 | 1 / 5 | **1 / 1** |

D は開始前0 Session、終了後2 Session、使用イベント93件、未帰属 Token 0。Input の内訳は Root **8,706,901**、子 **2,098,062**。最初と最後の Usage Event の差は約 **14分42秒**（実作業時間ではない）。D の Total Input は A 比 **−3.5%**、B 比 **−17.2%**、C 比 **−50.9%** だったが、Review Scope / Browser 実行や Agent 構成が固定されていないため、**「単独方式が Token 効率に優れる」とは結論できない**。

**レビュー結果:** D はコントラスト不足を P2（背景に応じて約2.59～2.76:1）とし、低い viewport におけるラベル見切れも **P2** と評価した。後者は A/C の P3 より重い Severity。D の独立報告は **320×180** でラベルの上端約178.8px・下端約204.4px、**568×240** でも下端約244px、document scroll lock / dialog の `touch-action: none` によるタッチ操作の救済不可を根拠とする。Severity の差は追加検討点であり、既存レポートの A/B/C 判定を遡って変更しない。

D は Node 24.22.1 / npm 11.19.1 で、`npm ci --offline`、**39ファイル・637テスト**、Typecheck、Production Build、`git diff --check` の成功を自己報告。Production Chrome では複数ページの Loading、refresh、modal / focus / scroll、Place 503 → Retry、Visit 追加後の必須 GET、Edit 保存 422 後の入力保持などを検証。初回の Sandbox 内テストで localhost `listen EPERM` が発生したが、必要な権限の実行後は全テスト成功と報告した。コード修正・Commit / Push・GitHub 投稿は行っていないと報告した。

**残留事項:** さらに単独実行を厳密に比較したい場合、D の子 Session が生じた Tool Call をローカルで追加監査し、単独実行の制御方法を実測してから別実験を設計する。今回の D の結果は A/B/C の探索的比較とは明確に区別する。

## 解釈上の限界と今後の判断

1. **単一 PR・3試行の探索的比較。** 実行順、モデルの非決定性、Cache 状態、委譲人数・役割、検証方法、Browser 異常を固定できておらず、Root の差だけの因果効果は分離できない。
2. **Collector は活動計測。** Local JSONL は公式の課金／利用枠 Ledger ではない。Fork / Archive / 継承履歴や未収集 Session による誤差の可能性を残す。今回の Snapshot は未帰属 Token 0 として整合したが、普遍的な網羅性を意味しない。
3. **品質の評価は限定的。** 共通 P2/P3 と Contract 確認は比較できるが、未知の欠陥検出率、一般的なレビュー精度、すべての Must Read 履行を保証しない。
4. **継続運用は可能と評価。** Root 短縮によって重要なレビュー発見事項が直ちに失われた兆候はなく、Owner Routing に沿う参照候補を確認した。ただし **Token 削減成功とは結論付けない**。
5. **今後の測定:** 必要なら委譲人数・検証 Scope・入力ファイルを固定した小規模比較で Root / Owner 読込の影響を分離する。自動注入、nested cwd、役割別 Must Read の動作確認は独立した残留 Gate として扱う。Token を減らすために検証・独立性・契約を機械的に削らない。

関連: [PR #75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) / [PR #72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) / [Compact Root 移行証跡](../../plans/agent-instruction-migration/compact-root-implementation.md) / [前日の Token 調査](codex-token-investigation-2026-10-27.md)。
