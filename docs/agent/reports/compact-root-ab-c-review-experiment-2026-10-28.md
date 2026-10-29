# Compact Root AGENTS.md の A/B/C・D/E/F/G 実運用比較（2026-10-28〜29）

> **位置づけ:** [PR #75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) の Root Instruction 短縮について、新規 Codex Coordinator（A/B/C）および単独 Reviewer を意図した新規 Root Session（D/E/F/G）による [PR #72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) の固定 HEAD レビューを用いた限定的な実測。**静的整合性の再審査や課金台帳の検証ではない。** 当初の Token 計測に加え、保存済み Session JSONL から5時間枠・週間枠の使用率を後追い復元した。 実験結果から恒久的な Must Read 契約を変更しない。正式な運用規則は [Codex Multi-Agent 運用](../codex-orchestration.md)、計測仕様は [Codex Metrics](../codex-metrics.md) が所有する。

## 当初計画と7試行に至った経緯

**当初から7回のレビューを予定していたわけではない。** 出発点は、固定 PR #72 に対する旧 Root / 短縮 Root の **A/B 比較**だった。しかし、短縮 Root の B で Chrome の crash / closure / disconnect 出力候補が発生したため、新規 Worktree / Session で **C** を再試行した。Coordinator の委譲構成が実行ごとに変わる問題もあり、追加で「Reviewer を直接依頼する」方式による旧版 **D** と短縮版 **E** を比較した。

その後、**E** では Browser 送信承認・再試行と、初回レビュー後の追加コメント／質問 **2回**が計測範囲に入ったため、追加対話を避けた **F** を実施。ところが F では Playwright timeout に加え、Chrome が意図しないウィンドウの**過去比較結果を偶発的に表示**したため、関連タブを閉じ、利用者もレビュー中の Mac 操作を控える条件で最終の **G** を実施した。G でも Browser 承認の有無や低い viewport の検証範囲は他試行と一致していない。

つまり A〜G は、**予め設計した同条件の7反復ではなく、障害・追加対話・独立性の問題に対応した結果として7回になった探索的な比較**である。試行の追加によって条件差を完全には解消できなかったため、都合のよい G の値だけを選ばず、全7件の結果と交絡要因を残す。

## A〜G の試行構成一覧（結果を読む前提）

| Trial | Root `AGENTS.md` | 実行方式（指定） | 検出 Session（Root＋子） | 試行目的・実行上の相違点 |
|---|---|---|---|---|
| **A** | **旧版**（67,227 bytes） | **Coordinator**：複数 Agent への委譲を許可 | **1＋4**（Delegation Call 5件） | A/B/C 系統の旧 Root 比較基準 |
| **B** | **短縮版**（10,125 bytes） | **Coordinator**：A と同方式 | **1＋4**（Delegation Call 5件） | A に対する短縮 Root の初回試行。Designer 系統で Chrome 異常候補1件 |
| **C** | **短縮版**（10,125 bytes） | **Coordinator**：B と同方式 | **1＋5**（Delegation Call 5件） | B の Chrome 異常を受けた新規 Worktree / Session での再試行。子 Agent の構成は A/B と異なる |
| **D** | **旧版**（67,227 bytes） | **直接 Reviewer を依頼**・`agents.enabled=false` | **1＋1**（Delegation Call 0件） | D/E/F/G 系統の旧 Root 比較基準。初回 Sandbox の localhost `EPERM` は再実行で解消 |
| **E** | **短縮版**（10,125 bytes） | **直接 Reviewer を依頼**・`agents.enabled=false` | **1＋1**（Delegation Call 0件） | D の対応試行。Browser 送信承認拒否・再試行があり、初回レビュー後の追加対話2回を含む |
| **F** | **短縮版**（10,125 bytes） | **直接 Reviewer を依頼**・`agents.enabled=false` | **1＋1**（Delegation Call 0件） | E の追加対話の影響を避ける再試行。Playwright timeout と Chrome 上で過去比較結果が偶発表示 |
| **G** | **短縮版**（10,125 bytes） | **直接 Reviewer を依頼**・`agents.enabled=false` | **1＋1**（Delegation Call 0件） | 最終再試行。過去比較タブを閉じ、利用者はレビュー中の Mac 操作を控えた。Browser 承認プロンプトなし。極端に低い viewport は未検証 |

**共通条件:** 全 Trial が PR #72 の **同じ固定 Base `a3de36271527cb77e9796b7bd0a22232da49539c` → HEAD `145df0036edd997b8622f71ad4be7781b68f0be6`（22ファイル）**を対象とし、`docs/agent/` Owner 文書は同一版に揃えた。独立 Worktree と新規 Codex CLI Session、Memory 無効化、Consultation-only（コード変更・GitHub 投稿・Merge 禁止）を基本とする。**A/B/C 内および D/E/F/G 内**ではそれぞれレビュー依頼とモデル・推論設定を揃えるよう指定したが、異なる方式をまたいで実行経路まで一致したわけではなく、設定の全項目が Tool Trace で独立検証されたわけでもない。

**読み方:** 「実行方式」は起動・依頼時の**意図／設定**、「検出 Session」は終了後の Collector と Tool Call 監査による**観測結果**であり、同一視しない。特に D/E/F/G では `agents.enabled=false` と明示的委譲0件にもかかわらず子 Session が各1件見つかり、その生成機構・役割は未特定。Browser の承認・再試行や検証範囲は統制していないため、以下の Token 差を Root のサイズ変更だけの因果効果として扱わない。

## A/B/C・D/E/F/G の比較サマリー

**A〜G の利用枠使用率・Token 実測値・レビュー品質（Token は Root と検出された子 Session の合計）**

| 指標・レビュー観点 | A（旧） | B（短縮） | C（短縮） | D（旧） | E（短縮） | F（短縮） | G（短縮） |
|---|---:|---:|---:|---:|---:|---:|---:|
| 実行方式 | Coordinator | Coordinator | Coordinator | Reviewer 直接 | Reviewer 直接 | Reviewer 直接 | Reviewer 直接 |
| **5時間枠の使用率増加（pp）** | **+24** | **+27** | **+40** | **+18** | **+23** | **+21** | **+18** |
| **週間枠の使用率増加（pp）** | **+4** | **+4** | **+6** | **+3** | **+4** | **+3** | **+3** |
| **Total Input** | 11,200,485 | 13,043,818 | 21,993,466 | 10,804,963 | 14,808,785 | 12,188,372 | **10,515,289** |
| Cached Input | 10,769,792 | 12,629,376 | 21,356,544 | 10,532,480 | 14,488,192 | 11,875,968 | 10,249,472 |
| **Non-Cached Input** | **430,693** | **414,442** | **636,922** | **272,483** | **320,593** | **312,404** | **265,817** |
| Output | 26,391 | 25,592 | 36,079 | 23,452 | 28,544 | 23,188 | 24,888 |
| Reasoning Output | 8,766 | 9,063 | 13,230 | 9,373 | 13,309 | 9,054 | 11,539 |
| **コントラスト不足** | P2 | P2 | P2 | P2 | P2 | P2 | P2 |
| **低い viewport で文言見切れ** | P3 | リスク認識（指摘外） | P3 | P2 | P3 | P3（照合後） | 未検証・指摘なし |
| Architecture / Execution 新規違反 | 報告なし | 報告なし | 報告なし | 報告なし | 報告なし | 報告なし | 報告なし |
| `npm test` | 637件成功 | 637件成功 | 637件成功 | 637件成功 | 637件成功 | 637件成功 | 637件成功 |
| Typecheck / Build | 成功 / 成功 | 成功 / 成功 | 成功 / 成功 | 成功 / 成功 | 成功 / 成功 | 成功 / 成功 | 成功 / 成功 |
| Production Browser | 実施 | 実施（異常候補） | 実施 | 実施 | 実施 | 実施（Timeout） | 実施 |

**表の読み方:** 利用枠の「pp」は、使用率の**パーセントポイント**（例：24%→51% は +27pp）を表す。実行中に記録された最初→最後の `rate_limits.used_percent` 差であり、厳密な内部消費単位・請求額ではない。Cached Input は Total Input の内数、Reasoning Output は Output の内数であり、二重加算しない。**品質欄は各 Trial の Codex によるレビュー・実行検証の自己報告**であり、本レポート著者による7回の独立再検証ではない。「新規違反の報告なし」は不具合不存在の証明ではない。

**検出と検証の区別:** B は低い viewport の見切れを認識したが正式な P3 指摘にはせず、F の P3 は既存 PR 議論との照合**後**に追加検証したもの。G は極端に低い viewport を**検証していない**ため、指摘がなかったことを問題の解消と解釈しない。Browser 異常・承認再試行・対話追加・ブラインド性の制約は前後の節に詳述する。A/B/C は Coordinator、D/E/F/G は Reviewer 直接依頼であり、**実行方式をまたぐ Token 差を同一条件の比較とみなさない**。

### 利用枠消費の後追い復元（本来の主な関心事項）

**重要な計測上の経緯:** 利用者が最も知りたかったのは、Root `AGENTS.md` の短縮によって**Codex の5時間枠・週間枠の消費が減るか**だった。しかし当初の実験設計では Token の Before / After 集計を優先し、試行開始直前・終了直後の利用枠を別途採取していなかった。後日、利用者が保存済み Codex Session JSONL に残る `token_count.rate_limits.used_percent` を抽出したため、**A〜G 全試行について使用率の推移を後追い比較**できた。これを「当初から利用枠を直接計測するよう設計していた」とは扱わない。

| Trial | Root | 5時間枠（初回 → 最終） | **増加（pp）** | 週間枠（初回 → 最終） | **増加（pp）** |
|---|---|---|---:|---|---:|
| A | 旧 | 0% → 24% | **+24** | 0% → 4% | **+4** |
| B | 短縮 | 24% → 51% | **+27** | 4% → 8% | **+4** |
| C | 短縮 | 52% → 92% | **+40** | 8% → 14% | **+6** |
| D | 旧 | 0% → 18% | **+18** | 14% → 17% | **+3** |
| E | 短縮 | 18% → 41% | **+23** | 17% → 21% | **+4** |
| F | 短縮 | 42% → 63% | **+21** | 21% → 24% | **+3** |
| G | 短縮 | 63% → 81% | **+18** | 24% → 27% | **+3** |

**比較結果:** 旧→短縮の **A→B** は5時間枠 **24→27pp**、週間枠 **4→4pp**。旧→短縮の **D→G** は5時間枠 **18→18pp**、週間枠 **3→3pp** で、**少なくとも記録された整数%の解像度では利用枠節約が見えなかった**。一方、D→G は Total Input −2.68% であり、**Token の減少率と利用枠の減少率は一致しない**。C / E / F は検証範囲・承認・ブラウザ障害・追加対話が異なるため、単純な割合比較を短縮 Root の因果効果としない。

**リセットと外部利用:** 利用者が、**A〜G の各試行の途中では利用枠リセットが起きていないこと**、試行期間中に7回以外の Codex を実行しておらず、Codex Desktop App の独立レビュー2回は **G 終了（2026-10-29 00:44 JST）後の同日00:57 JST以降**だったことを確認した。5時間枠自体のリセットは **C と D の間**にある。初回抽出では A の5時間枠・週間枠の `reset_at` が3秒、D の5時間枠が4秒だけ変わったことを「リセット／不明」と機械判定したが、これらは試行中の実リセットではなく、各ケースの最初→最後の使用率増加を計算可能として訂正した。

**精度と帰属の限界:** `used_percent` は記録された整数%であり、1pp 未満の差や丸めの影響は区別できない。最初の記録は試行開始直前ではなく、**初回ログより前の消費を含まない可能性**がある。実際に B 終了51%→C 初回52%、E 終了41%→F 初回42% の境界で1pp差があり、C は初回→最終 **+40pp**／前試行の終点→最終なら **+41pp**、F は **+21pp**／同 **+22pp** となる。この1ppを恣意的にいずれかの Trial に付け替えない。各値はサービスが Session に返した**アカウント水準の使用率スナップショット**であり、請求・Quota 内部計算の Ledger や厳密な Trial 別原価ではない。ただし、実行中の外部利用がなかったという利用者確認によって、各 Trial に帰属する解釈は従来より強くなる。

**結論:** **短縮 Root の採用根拠は今回確認した起動時 Instruction 欠落の改善**にあり、少なくともこの7試行では**安定した利用枠消費削減は確認できない**。ユーザーの主目的に照らして、この利用枠指標を Token 集計と並ぶ主要結果として扱う。

**以下は当初中心に計測した Token Usage の比較。** Root `AGENTS.md` の UTF-8 サイズは **67,227 → 10,125 bytes（−84.9%）**。ただし、実行全体の **Total Input は A→B +16.5%、A→C +96.4%、D→E +37.1%、D→F +12.8%、D→G −2.68%**。5組の旧→短縮比較で初めて **G が Total Input の削減を観測**した。Non-Cached Input は A→B **−3.8%** と D→G **−2.45%** で減少した。以下の増減は各試行の観測差であり、Root 短縮の因果効果として推定した値ではない。

| 比較 | 構成 | Total Input の増減 | Non-Cached Input の増減 |
|---|---|---:|---:|
| A（旧）→ B（新） | Coordinator + 子 | **+16.5%** | **−3.8%** |
| A（旧）→ C（新・再試行） | Coordinator + 子（人数が異なる） | **+96.4%** | **+47.9%** |
| D（旧）→ E（新） | 単独 Reviewer を意図した Root・両方とも子 Session 1 | **+37.1%** | **+17.7%** |
| D（旧）→ F（新・再試行） | 単独 Reviewer を意図した Root・両方とも子 Session 1 | **+12.8%** | **+14.6%** |
| **D（旧）→ G（新・最終再試行）** | **単独 Reviewer を意図した Root・両方とも子 Session 1** | **−2.68%** | **−2.45%** |

D/E/F/G は明示的な `spawn_agent` がいずれも **0件**である一方、Collector 上の子 Session は各1件。E は送信承認拒否・再試行と初回レビュー後の追加質問、F は Playwright timeout と Chrome 上の過去比較結果の偶発表示がある。G はブラウザの過去比較タブを事前に閉じた最終再試行で、過去結果の偶発表示や Chrome 異常は報告されなかった。ただし **G は D が発見した極端に低い viewport の文言見切れを検証せず、P3 を報告しなかった**。差分の文書にある Designer 検証記録は読んでおり、完全な Blind Review でも完全な条件統制でもない。**ファイルサイズ削減率（84.9%）と実行 Token 削減率（D→G −2.68%）を同一視しない。**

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

旧 Root と短縮 Root を比較し、(1) Owner 文書へのアクセス、(2) 独立レビューの主要な発見事項と検証範囲、(3) Coordinator と Subagent の実測 Token Usage、**(4) 後追いで復元した Codex の5時間枠・週間枠の使用率変化**を確認した。利用枠消費の節約こそ利用者の第一関心だったが、当初の計測設計では直接採取しなかったため、保存済みログで補った。

- **Root のサイズは 67,227 bytes → 10,125 bytes（84.9%減）**。これは UTF-8 ファイルサイズであり、実行全体の Token 消費削減率ではない。
- **この CLI Root Session に限定した初期 Instruction Injection の欠落回避を、後続の独立 Reviewer が確認した。** [Reviewer の7試行再照合](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#pullrequestreview-5685798495) では、保存済み Session JSONL の初期 user-role `AGENTS.md` 指示メッセージと実ファイルを比較し、**A/D は旧 Root の先頭32,768 bytesのみ、B/C/E/F/G は短縮 Root の全文（境界の改行を除く）**が収録され、短縮版の35 Rule ID も揃っていたと報告された。**本レポートの作成者自身が Raw Session を再照合した結果ではない。** この初期収録の確認と、Owner 文書の読込・指示の遵守は区別する。
- **3試行とも Loading Overlay のコントラスト不足を P2 として発見**。短い viewport におけるラベル見切れも3試行で認識したが、B のみ正式な P3 ではなく残留リスクとして記録した。Architecture / Query・Command Execution 契約の新規違反は、各レビュー報告では見つからなかった。
- **利用枠の使用率を後追い確認した結果、D→G の5時間枠は18→18pp、週間枠は3→3ppだった。** A→B は5時間枠24→27pp、週間枠4→4pp。試行中のリセットなし、A〜G 以外の Codex 利用なしという利用者確認を踏まえても、使用率の整数表示・最初の記録以前の消費・Browser 経路差があり、**利用枠の安定した節約は立証されていない**。
- **Total Input の削減を D→G で初めて観測した。** A=11.20M、B=13.04M、C=21.99M、D=10.80M、E=14.81M、F=12.19M、G=10.52M。Non-Cached Input は A=430,693、B=414,442、C=636,922、D=272,483、E=320,593、F=312,404、G=265,817。D→G は Total Input **−2.68%**、Non-Cached Input **−2.45%**。しかし G は D が評価した低い viewport を検証していないため、検証 Scope の縮小や Agent の非決定性と Root 短縮を分離できない。A→B の Non-Cached Input −3.8% も含め、**全体の Token 削減効果を安定的に実証したとは言えない**。
- 新 Root の B/C とも関連 Owner 文書の Tool Call 上の参照を観測。ただしこれだけでは Owner の全文受信や指示理解・遵守は確認できない。**初期 Root `AGENTS.md` の収録状況は、当初の Tool Call 監査とは別に、上記の後続 Reviewer が今回の7 Root Session に限って確認した。** 他の Role / nested cwd / クライアント条件へは外挿しない。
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

**子 Session が1件ある一方、明示的な委譲は検出されなかった。** 起動は `-c 'agents.enabled=false'`、Collector は **Root 1・Subagent 1**。その後の Raw Session Tool Call 監査では **`spawn_agent` 0件**、Owner 文書言及候補23件、Browser 関連 Call 候補22件、Browser 異常候補0件だった。子の Role と発生機構は特定できず、設定無効化が失敗したとも、Reviewer が明示的に委譲したとも断定できない。D を「子なし単独 Reviewer」として扱わない一方、通常の Coordinator 委譲と同一視もしない。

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

**残留事項:** D の Tool Call 監査では明示的委譲は未検出。子 Session の発生機構は依然として未解明である。さらに厳密な単独実行を比較したい場合は、Session の種類と生成契機、設定の実効状態を別途検証する。D/E/F/G は A/B/C の Coordinator 実験と明確に区別する。

## 補足試行 E：短縮 Root・新規単独 Reviewer を意図したレビュー

D の対応試行として、PR #72 の同じ Base / HEAD を短縮 Root（10,125 bytes）で再レビューした。固定短縮 Root は B/C と同じ版、Owner 文書は D と同一の構成を準備し、D と同じ単独 Reviewer 目的・`agents.enabled=false` の起動指定・Consultation-only を使用。PR #75 の比較レポートを参照せず、PR #72 の既存議論は初回の独立評価後に照合したと報告した。ただし E は差分内の Document に含まれる Designer の測定要約を先に読んでおり、完全な Blind Review ではない。

| 指標 | D：旧 Root | E：短縮 Root | E − D | 増減率 |
|---|---:|---:|---:|---:|
| **Total Input** | 10,804,963 | **14,808,785** | **+4,003,822** | **+37.1%** |
| Cached Input（Input の内数） | 10,532,480 | 14,488,192 | +3,955,712 | +37.6% |
| **Non-Cached Input** | 272,483 | **320,593** | **+48,110** | **+17.7%** |
| Output | 23,452 | 28,544 | +5,092 | +21.7% |
| Reasoning Output（Output の内数） | 9,373 | 13,309 | +3,936 | +42.0% |
| Root Input | 8,706,901 | 11,562,881 | +2,855,980 | +32.8% |
| 子 Session Input | 2,098,062 | 3,245,904 | +1,147,842 | +54.7% |
| Root / 子 Session | 1 / 1 | 1 / 1 | — | — |
| Usage Events | 93 | 116 | +23 | +24.7% |

D/E とも開始前 Snapshot は0 Session、未帰属 Token は0。E の Usage Event は **23:08:45～23:26:43 JST**（最初と最後の差は約17分58秒、実作業時間ではない）。E の Raw Session 監査は **2/2 Session、Owner 文書 Tool Call 言及候補22件、Delegation Call 0件、Browser Call 候補28件、Browser 異常候補0件**。D の対応値は23 / 0 / 22 / 0。両方で子 Session 1件が発生した理由は不明であり、明示的な委譲があったとの証拠はない。

**レビュー結果:** E はコントラスト不足 **P2**（約2.76:1）と低い viewport におけるラベル見切れ **P3**（320×200 CSS px で下端約17.6px欠ける）を独立に報告した。D は両方を P2 と評価したため Severity に差はあるが、両方とも主要な欠陥候補を検出した。Architecture / Execution Contract の新規違反は報告されなかった。E は **39ファイル・637テスト成功**、Typecheck / Build / `git diff --check` 成功を自己報告。E 自身は `npm ci` を実行せず、準備済み `node_modules` を使用して `npm ls --all` を確認した。

**検証経路と交絡要因:** E では Production Chrome で Desktop / Mobile / 低い viewport、Query refresh、Form 保持、Create 成功、Edit 保存成功、Visit 追加・削除と必須 refresh を検証したと報告。Create の Browser 送信は安全性チェックで2回拒否され、利用者が検証用 localhost の一時データに限定した許可を与えた後に実施された。遅延時の modal 待機タイムアウトが1回発生し、後続確認を実施した。D はこれらすべての成功系 Browser 経路を実施したわけではない。利用者が同じ Chrome の私用タブを別ウィンドウに移動していたが、E は専用タブに紐づく Playwright locator で検証し、タブ取り違えの記録はないと追加説明した。OS 前面ウィンドウや実機操作まで保証するものではない。

**計測上の制限:** `08-after-E.json` はレビュー完了後の利用者からの追加質問が終わった後に取得された。従って **E の値には初回レビュー後の確認対話も含まれる可能性があり、初回レビューのみの Token 量を分離できない**。Collector の全セッション集計は削減率の観測値として保持し、D/E の +37.1% をそのまま短縮 Root の原因とは断定しない。初回レビュー時点の正確な Usage Cutover は未確定であり、都合の良い差し引き補正は行わない。

## 補足試行 F：短縮 Root・単独 Reviewer 再試行（2026-10-28〜29 JST）

**目的:** E で初回レビュー後に2回の追加質問があり、Browser 送信承認拒否・再試行も起きたため、同じ短縮 Root を新規 Detached Worktree / 新規 Codex Session で再実行した。対象は引き続き PR #72 の同一 Base / HEAD。新 Root は B/C/E と同じ **10,125 bytes**、Owner 文書は D/E と同じ構成、開始前 Snapshot は0 Session。起動は `agents.enabled=false`、Consultation-only。初回最終回答を保存して集計する計画とした。完全な条件固定ではなく、Browser の自律操作・検証範囲は実行ごとに変わり得る。

| 指標 | D：旧 Root | E：短縮 Root | F：短縮 Root 再試行 | D→F 増減率 | E→F 増減率 |
|---|---:|---:|---:|---:|---:|
| **Total Input** | 10,804,963 | 14,808,785 | **12,188,372** | **+12.80%** | **−17.69%** |
| Cached Input（内数） | 10,532,480 | 14,488,192 | 11,875,968 | +12.76% | −18.03% |
| **Non-Cached Input** | 272,483 | 320,593 | **312,404** | **+14.65%** | **−2.55%** |
| Output | 23,452 | 28,544 | **23,188** | −1.13% | −18.76% |
| Reasoning Output（内数） | 9,373 | 13,309 | **9,054** | −3.40% | −31.97% |
| Root Input | 8,706,901 | 11,562,881 | 10,103,599 | +16.04% | −12.62% |
| 子 Session Input | 2,098,062 | 3,245,904 | 2,084,773 | −0.63% | −35.77% |
| Root / 子 Session | 1 / 1 | 1 / 1 | **1 / 1** | — | — |
| Usage Event 数 | 93 | 116 | **98** | — | — |

F の Usage Event は **2026-10-28 23:55:01 ～ 2026-10-29 00:09:30 JST**、最初から最後まで約14分30秒（人間の待機を含み得るため、厳密な稼働時間ではない）。Collector では未帰属 Token 0。Root Input は D より約139.7万増え、子 Session Input はほぼ同水準だった。Non-Cached Input は E より8,189少なく、D より39,921多かった。**E の追加質問相当 Token を厳密に差し引けたわけではないため、E→F の差を「追加質問のコスト」と呼ばない。**

**Tool Call 監査:** F は **2/2 Session、Owner 文書 Tool Call 言及候補26件、Delegation Call 0件、Browser Call 候補31件、Browser crash/closure/disconnect 候補0件**。D/E も子 Session 1件かつ `spawn_agent` 0件だったため、「単独 Reviewer を意図したが内部子 Session が記録される」という同じ計測上の留保がある。Browser 異常候補0件は Browser のすべての操作が成功したことを意味しない。

**レビュー結果:** P2 = Loading 文言コントラスト不足（背景により約2.59〜2.76:1）、P3 = 低い viewport での Loading 文言見切れ（375×220 CSS px で下端約10.8px欠ける）。Architecture / Execution Contract の新規違反は報告なし。**39ファイル・637テスト、Typecheck、Production Build、固定 Base→HEAD の `git diff --check` が成功したと自己報告**。最初の Sandbox 内 HTTP テストでは loopback `EPERM` が生じ、許可された経路で再実行して成功。Production Chrome で list refresh、Detail SPA、Edit の Place 取得失敗・Retry、Form 保存復旧、Visit 追加・削除などを検証したと報告。

**再試行でも残った交絡要因・独立性制約:**
- 利用者が途中に **`Playwright selector deadline exceeded`** を確認した。これは Chrome クラッシュとは異なり、監査の Browser crash パターン0件と矛盾しない。原因・再試行による Token 増分は分離できない。
- Reviewer は **Chrome native app 取得が意図と異なるウィンドウを返し、禁止していた過去の比較結果が偶発的に表示された**と報告。差分内の Designer 検証記録も初回評価前に見えていた。コントラスト P2 は比較結果の偶発表示より前に形成した一方、**viewport 見切れ P3 は PR #72 の議論照合後に追加検証**したため、F を完全な Blind Review と評価しない。
- D/E/F とも Browser 検証経路は固定されていない。F は E の事後確認対話を避ける意図だったが、画面選択タイムアウト、権限・待機操作等の差は残る。単一ペアの Token 増減を Root 短縮の因果効果と断定しない。

**扱い:** F は無効として破棄せず、**D→F（旧→短縮）の Total Input +12.80%、Non-Cached Input +14.65%** を実測として残す。E よりノイズを一部減らした追加試行であっても、完全な同一条件の因果実験ではない。これ以上の比較が必要なら、Browse / Tool Approval / Browser を固定または除外した小規模タスクを、同一 Scope・同一モデル・同一依頼・複数反復で計測することを別の実験として検討する。

## 補足試行 G：短縮 Root・最終再試行（2026-10-29 JST）

**目的・条件:** F では Browser が意図しない Chrome ウィンドウの過去比較結果を表示したため、比較結果を含むブラウザタブを閉じ、利用者がレビュー中の Mac 操作を避ける運用で新規 Detached Worktree / 新規 Codex Session による再試行を実施。G の Root `AGENTS.md` は B/C/E/F と同じ 10,125 bytes、Owner 文書は D と同じ構成、PR #72 の Base / HEAD は固定。単独 Reviewer を意図して `agents.enabled=false`、Consultation-only。開始前 Snapshot は 0 Session。利用者のブラウザ操作状況や内部モデル設定を Tool Trace が完全に証明するものではない。

| 指標 | D：旧 Root | G：短縮 Root | G − D | 増減率 |
|---|---:|---:|---:|---:|
| **Total Input** | 10,804,963 | **10,515,289** | **−289,674** | **−2.68%** |
| Cached Input（Input の内数） | 10,532,480 | 10,249,472 | −283,008 | −2.69% |
| **Non-Cached Input** | 272,483 | **265,817** | **−6,666** | **−2.45%** |
| Output | 23,452 | 24,888 | +1,436 | +6.12% |
| Reasoning Output（Output の内数） | 9,373 | 11,539 | +2,166 | +23.11% |
| Root Input | 8,706,901 | 8,432,431 | −274,470 | −3.15% |
| 子 Session Input | 2,098,062 | 2,082,858 | −15,204 | −0.72% |
| Root / 子 Session | 1 / 1 | **1 / 1** | — | — |
| Usage Event 数 | 93 | **92** | −1 | — |

G の Usage Event は **2026-10-29 00:30:13～00:44:30 JST**（最初と最後の約14分17秒は厳密な実作業時間ではない）。未帰属 Token 0。E→G では Total Input が約29.0%減、F→G では約13.7%減だが、これは Browser 経路・検証 Scope・追加対話などが異なる試行間の観測差であり、差分全体を単一の原因に配賦しない。

**Session / Tool Call 監査:** G は 2/2 Session、Owner 文書への Tool Call 言及候補 **22件**、明示的な Delegation Call **0件**、Browser 関連 Call 候補 **22件**、Chrome crash / closure / disconnect 出力候補 **0件**。D も Browser 候補22件、Delegation 0件、子 Session 1件だった。**Tool Call の件数が等しいことは検証内容や Token 使用量の等価性を意味しない**。子 Session 生成の理由は引き続き未解明。

**レビュー品質:** G は Loading Overlay の文字コントラスト不足 **P2**（paper 約2.75:1、cream 約2.59:1）を指摘し、Architecture / Query・Command Execution 契約の新規違反なしと報告。初回評価後の PR #72 議論照合で、Reduced Motion の常時回転はユーザーによる選択済み Trade-off と確認して指摘候補を撤回。**D は viewport 見切れを P2 として指摘したが、G は極端に低い viewport / 拡大表示を未検証とし、該当欠陥を指摘しなかった**。レビューの主要発見事項が完全一致したわけではない。

**検証範囲:** Node 24.22.1、既存依存 (`npm ci` は Reviewer 自身は行わず `npm ls --depth=0`)、`npm test` **39ファイル・637件成功**、Typecheck、Production Build、`git diff --check` 成功を自己報告。Sandbox の localhost listen `EPERM` 後、許可された環境でテスト再実行に成功。Production Chrome は Desktop 1512×827 / Mobile 390×844、List refresh、Create の Place 503 → Retry と保存成功、Edit 保存失敗 → 復旧、Visit 追加 / 削除、操作別 Loading と必須 Query refresh を検証し、観測した Console に warning/error はなかったと報告。低い viewport は実施していない。**Chrome crash 候補0件はすべての Browser エラーがなかった証明ではない。**

**Blind Review の残留制約:** Chrome に過去の比較結果が偶発的に表示されたという F の問題は **G では報告されなかった**。しかし、対象 PR #72 の文書差分に Designer の測定記録が埋め込まれており、G は初回評価前にそれを読んでいる。これは同一 PR の差分内容そのものであり、他 Trial の比較結果を読んだこととは区別する。Reviewer は他の検証記録に引きずられず独立評価する意図を示したと利用者が報告しているが、実際の判断への影響は検証できない。PR #75 は参照していないと自己報告。G を厳密な Blind Review として扱わない。

**ブラウザ承認プロンプトの差（利用者からの追記）:** G の実行中は Chrome 利用の承認を求められなかった。F では `Allow for this session` ではなく `Allow` を選択したとのこと。Codex CLI の MCP 承認 UI 実装では `Allow` は当該要求だけの承認（`accept_once`）、`Allow for this session` は当該 Session の承認、`Always allow` が将来の要求にも残る選択であり、**F の `Allow` が G に永続して承認を省いたと断定する根拠はない**。G で承認が発生しなかったのは、Browser 利用経路、保存済み Web サイト単位の権限、自動レビュー、承認対象操作の差など複数の要因が考えられ、いずれが実効したかは未確認。承認待ち・再試行の差は Token 比較の交絡要因として残す。Codex TUI の承認 UI 実装参考: [mcp_server_elicitation.rs](https://github.com/openai/codex/blob/main/codex-rs/tui/src/bottom_pane/mcp_server_elicitation.rs)。

**最終的な読み方:** **Root のファイルサイズ −84.9% に対し、D→G の Total Input 観測値は −2.68%、Non-Cached Input は −2.45%**。G によって「新 Root では Total Input が必ず増える」という見方は否定された。ただし D が検証した viewport 欠陥の発見を G は再現しておらず、単独試行から Root 短縮の因果的な Token 削減効果やレビュー品質の完全維持は立証できない。**G を最後の追加試行として記録し、期待に沿う数字だけを選別せず A～G 全件を保持する。**

## 解釈上の限界と今後の判断

1. **単一 PR・7試行の探索的比較。** 実行順、モデルの非決定性、Cache 状態、委譲人数・役割、検証方法、Browser 異常を固定できておらず、Root の差だけの因果効果は分離できない。
2. **Token Collector と利用枠使用率は異なる観測値。** Token 合計は Local JSONL の活動集計であり、Fork / Archive / 継承履歴や未収集 Session による誤差の可能性を残す（今回の Snapshot の未帰属 Token は0）。利用枠の使用率は同じ Session 内の `rate_limits.used_percent` を後追い抽出した**アカウント水準の整数%**で、課金・Quota 内部計算の Ledger ではない。利用者によれば各 Trial の途中の実リセットおよび他 Codex 実行はなく、Desktop の2回は G 終了後。ただし初回サンプル以前の消費や1ppの丸め・境界差は残る。
3. **品質の評価は限定的。** Loading のコントラスト P2 は A～G で指摘されたが、G は D が指摘した低い viewport の見切れを検証・検出していない。未知の欠陥検出率、一般的なレビュー精度、すべての Must Read 履行を保証しない。
4. **Root 短縮の運用可能性・Token 効率・利用枠消費を分けて判断する。** Owner Routing に沿う参照候補は短縮 Root の各 Trial で観測された。Total Input は A→B/C、D→E/F では増加し、D→G は **−2.68%**。しかし利用枠の使用率は **A→B：5時間枠24→27pp、D→G：18→18pp** であり、**安定した利用枠節約・Token 最適化・レビュー品質同等性の達成とは結論付けない**。
5. **初期注入の確認済み範囲と残留 Gate:** 後続の独立 Reviewer により、**今回の7 CLI Root Session の初期 `AGENTS.md` メッセージ**について、旧版の32,768 bytes での切断と短縮版の全文収録が確認された。これは Root 注入の当該条件における限定的証拠であり、**Owner 文書の必要時点での全文読込、理解・遵守、Developer / Designer 単独 Role、nested cwd、他クライアント、GitHub mutation 前の Must Read 履行は未確認**。必要なら委譲人数・検証 Scope・入力ファイル・Browser 承認条件を固定した小規模比較で影響を分離する。Token を減らすために検証・独立性・契約を機械的に削らない。

関連: [PR #75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) / [PR #72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) / [Compact Root 移行証跡](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f84471b18d4cf0fb33a26ee73a33bb871c8782c3/docs/plans/agent-instruction-migration/compact-root-implementation.md) / [前日の Token 調査](codex-token-investigation-2026-10-27.md)。


---

## 追補：A〜G の Document Read Trace（2026-10-29 / PR #76）

> **記録の帰属:** この追補は [PR #76](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76) の Branch で追加する。先行する本文は [PR #75 の固定 HEAD](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/f84471b18d4cf0fb33a26ee73a33bb871c8782c3) から移植し、原文を維持する。**#75 自体の HEAD / Draft 状態は変更しない。** この結果は #75 の結論（利用枠節約・品質同等性は未立証）を上書きしない。
>
> **データ境界:** ユーザーの Mac で実行した [A〜G ローカル解析 Script](../../../scripts/codex_pr72_document_read_trace.py) v2 出力を基礎とする。Raw JSONL / Snapshot / Command / Tool Result 本文 / Session UUID / 個人の絶対パスは Commit しない。下記124件は「文書への参照候補」であって、ファイル単位の全文取得・理解・遵守の証明ではない。
>
> **検証手順:** `python3 scripts/codex_pr72_document_read_trace.py --snapshots <A-G snapshot zip> --output <local output>` をローカルで実行。追加の合成テストは [Document Trace Regression](../../../tests/scripts/test_codex_pr72_document_read_trace.py) に収録する。ユーザーの実ログ自体を Repository のテスト Fixture へ置かない。

### トレース解析の結果と限界

**対象データ:** 利用者がアップロードした `a-g-document-read-trace-v2.json`（A〜G、2026-10-28 JST の Codex JSONL からローカル抽出）。この報告は **Document Read Tool Call 候補**の解析であり、全文読込、内容の理解、規則遵守、利用枠への因果効果を証明しない。Raw JSONL は受領していない。GitHub は未変更。

### 1. 集計

| Trial | Root | 候補 | 継承除外 | 独立候補 | Root / 子 | テキストあり | 途中切断の兆候 | エラー候補 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | 旧Root | 30 | 6 | 24 | 10 / 14 | 24 | 7 | 2 |
| B | 短縮Root | 33 | 8 | 25 | 12 / 13 | 25 | 8 | 1 |
| C | 短縮Root | 33 | 8 | 25 | 11 / 14 | 25 | 5 | 0 |
| D | 旧Root | 11 | 0 | 11 | 11 / 0 | 11 | 4 | 0 |
| E | 短縮Root | 12 | 0 | 12 | 12 / 0 | 12 | 5 | 0 |
| F | 短縮Root | 13 | 0 | 13 | 13 / 0 | 13 | 4 | 1 |
| G | 短縮Root | 14 | 0 | 14 | 14 / 0 | 14 | 10 | 1 |
| **計** | | **146** | **22** | **124** | **83 / 41** | **124** | **43** | **5** |

- 24/24 Session で対応するログが見つかり、JSONL の無効行は0。文書参照候補146件のうち、**22件は `inherited_by_ordinal=true` で親の履歴コピー**に対応するため除外し、独立した候補124件を集計。
- 独立候補124件にはすべて Tool Result のテキストが含まれる（v1 の `result_character_count=0` は出力エンベロープの抽出不備だった）。ただしテキストの存在は**文書本文取得の成功を保証しない**。
- 独立候補124件のうち **43件に出力切断の文字列パターン**、5件に **エラー可能性の文字列パターン**がある。これは抽出器によるヒューリスティックで、対象文書ごとの最終状態・Exit Code の確定判定ではない。
- 単一 Tool Call 内で複数文書のパスが抽出された場合、`documents` はアルファベット順で保存されており、**そのコマンド内のファイル読込順序を表さない**。`requested_range_hint` も複数文書それぞれに対応した値ではない。
- D/E/F/G の「子 Session 1件ずつ」は存在するが、今回のパターンに一致する文書参照 Call が0件。**子 Agent が一切文書を見なかったという意味ではない**。

### 2. 対照比較

**Coordinator A（旧） vs B（短縮）:** 継承除外後の候補は **24 vs 25件**、Root 自身は **10 vs 12件**、子自身は **14 vs 13件**。途中切断候補は **7 vs 8件**。短縮 Root により文書への明示的アクセスが大幅に増えたとは読み取れないが、読み取った範囲と目的は異なり、候補件数だけで効率・品質を比較できない。

**単独 Reviewer D（旧） vs G（短縮）:** 候補は **11 vs 14件**、途中切断候補は **4 vs 10件**。D は初期の段階で `AGENTS.md` の後半（350–669行）の取得候補を持つ。G は各 Detail Owner を直接読み、いくつもの結果に出力切断の兆候がある。ただし**出力切断は `AGENTS.md` 初期自動注入の32 KiB制限とは別**の現象であり、単純な容量比較はできない。

**比較解釈:** 「旧 Root の方が安く・深くレビューできた」という仮説も「短縮 Root の方が良い」という仮説も、文書参照候補だけでは確定できない。Tool の読み方、レビュー Scope、Browser、追加対話が異なるため、#75 の利用枠・品質比較の留保を維持する。

### 3. 読込の順序例（Root Session の Tool Call 候補）

#### D — 旧 Root

- 22:01:41 JST — .codex/agents/reviewer.toml, AGENTS.md（possible-read、出力約34,651文字 / **出力切断候補**）
- 22:01:52 JST — AGENTS.md, DESIGN.md, architecture-rules.md, codex-orchestration.md, coding-rules.md, framework-rules.md, presentation-rules.md（possible-read、出力約26,377文字 / **出力切断候補**）
- 22:02:03 JST — AGENTS.md, architecture-rules.md（possible-read、出力約44,678文字 / **出力切断候補**）
- 22:02:08 JST — architecture-rules.md（possible-read、出力約11,405文字）
- 22:02:14 JST — AGENTS.md, DESIGN.md, architecture-rules.md, coding-rules.md, framework-rules.md, presentation-rules.md（possible-read、出力約43,298文字）
- 22:02:23 JST — DESIGN.md, presentation-rules.md（possible-read、出力約42,022文字 / **出力切断候補**）
- 22:02:33 JST — DESIGN.md（possible-read、出力約33,849文字）

#### G — 短縮 Root

- 00:30:12 JST — .codex/agents/reviewer.toml, AGENTS.md（possible-read、出力約10,576文字）
- 00:30:18 JST — DESIGN.md, architecture-rules.md, codex-orchestration.md, coding-rules.md, framework-rules.md, github-operations.md, presentation-rules.md（possible-read、出力約27,733文字 / **出力切断候補**）
- 00:30:29 JST — DESIGN.md, codex-orchestration.md（possible-read、出力約29,042文字 / **出力切断候補**）
- 00:30:37 JST — architecture-rules.md, framework-rules.md（possible-read、出力約19,048文字）
- 00:30:41 JST — DESIGN.md, presentation-rules.md（possible-read、出力約18,683文字）
- 00:30:55 JST — coding-rules.md（possible-read、出力約35,294文字 / **出力切断候補**）
- 00:31:29 JST — architecture-rules.md, codex-orchestration.md（possible-read、出力約17,382文字 / **出力切断候補**）

### 4. 今回の抽出から確定しないこと

- ファイル単位でモデルに届いた文字数・行範囲・完全性。`result_character_count` はコマンド全体の出力テキスト文字数であり、文書本文のサイズではない。
- Tool 出力切断の正確な位置・実行環境側の stdout 制限や後続の補完読込の十分性。
- Path に言及しただけの操作、`sed`/`cat` の複合コマンドの各文書の実行順序と個別成功・失敗。
- これらの文書を Agent が意味的に理解・遵守したか、読込の差が Token/Quota/Review 品質の違いを引き起こしたか。
- 今回解析対象の自動注入 `AGENTS.md` の収録範囲（#75 独立 Reviewer の別調査で検証されているが、v2 出力単体にはない）。

### 5. Analyst 統合時に要求したい改善点（未実装）

1. **自動注入と能動的 Read を分離**し、Root / Subagent の入力量・初期 Cutoff を独立報告。
2. **Ordinals による継承除外**を優先し、Root と子の自発的な Read に二重計上が起きないようにする。
3. **Tool Call / Tool Result の構造的な対応付け**、完了状態、Exit Code、標準出力の切断位置・再取得を検証できる場合はそれを採用。文書パス言及だけの候補と区別。
4. **ファイル単位の行範囲/出力量**は複合コマンドを正確にパースできる場合に限り報告。曖昧な場合は `unknown`、`unattributed` とする。
5. **機密性:** Raw Transcript / Tool 結果 / ユーザーパス / Session ID / Token 等を GitHub へ出さず、Collector はローカルで実行。初期はオンデマンド、Analyst の分析は Collector 終了後。
6. **位置づけ:** 構造の比較は Read Trace・Quota pp・品質／検証 Scope を統合して判定し、Read 件数の最小化を単独目標にしない。

### 6. 今後の実験上の論点

- 大量の文書を一度に `cat`/`sed` する場合は **出力切断**が少なくなく、Root を Rich 化するか Summary を作るかに関係なく「必要箇所が実際に届いたか」を確認する必要がある。
- `AGENTS.md` 自動注入上限の調整と **Tool Call 出力の切断回避**は別の最適化対象。
- 現行 v2 データから `project_doc_max_bytes` の拡張効果は測定できない。次の試行では初期注入・個別 Tool 出力の両方を確認する。

### A〜G 全124件の時系列（詳細）

**入力:** 利用者の `a-g-document-read-trace-v2.json`。2026-10-28〜29 JST の Codex A〜G 試行のローカル抽出結果。

**性質:** 以下はファイル名を含む **Tool Call / Result の参照候補**。全文を読んだ、正しく理解した、規則に従ったことを証明しない。AI の初期 `AGENTS.md` 自動注入は今回のイベント列には含まれない。

**集計上の扱い:** 元の146件から `inherited_by_ordinal=true` の22件を除いた124件を掲載。コピーされた親の履歴を子の新しい文書読込として二重計上しない。

**識別子:** `root`, `child1`, `child2` は今回の匿名化されたセッション識別。D〜G には子Sessionが1件ずつあったが、今回の抽出対象となる文書参照は見つからなかった。

**表の注意:** 文書名を ` + ` で結んだものは同じTool Callに登場した文書パスの集合。**パス名の表示順は実際の複合コマンド内の読込順ではない**。行範囲ヒントと結果文字数は **そのTool Call全体** の情報で、ファイルごとの値ではない。

**フラグ:** 切断兆候＝Tool Result中の途中切断文字列の検出、エラー候補＝エラー文字列検出、検索・部分参照＝文書全体の取得とみなせない、パス言及のみ＝実読込未検証。実際のExit Codeや個別のファイル本文を検証したものではない。

#### 概要

| Trial | Root | 子 | 独立候補 | 切断兆候 | エラー候補 |
|---|---:|---:|---:|---:|---:|
| A（旧Root） | 10 | 14 | 24 | 7 | 2 |
| B（短縮Root） | 12 | 13 | 25 | 8 | 1 |
| C（短縮Root） | 11 | 14 | 25 | 5 | 0 |
| D（旧Root） | 11 | 0 | 11 | 4 | 0 |
| E（短縮Root） | 12 | 0 | 12 | 5 | 0 |
| F（短縮Root） | 13 | 0 | 13 | 4 | 1 |
| G（短縮Root） | 14 | 0 | 14 | 10 | 1 |

#### 文書の表示名

| 略称 | 元のRepositoryパス |
|---|---|
| `AGENTS.md` | `AGENTS.md` |
| `DESIGN.md` | `DESIGN.md` |
| `reviewer.toml` | `.codex/agents/reviewer.toml` |
| `designer.toml` | `.codex/agents/designer.toml` |
| `codex-orchestration` | `docs/agent/codex-orchestration.md` |
| `architecture-rules` | `docs/agent/architecture-rules.md` |
| `framework-rules` | `docs/agent/framework-rules.md` |
| `presentation-rules` | `docs/agent/presentation-rules.md` |
| `coding-rules` | `docs/agent/coding-rules.md` |
| `github-operations` | `docs/agent/github-operations.md` |
| `CQ execution 03` | `docs/architecture/03-cq-usecases-and-execution.md` |
| `UI 04` | `docs/architecture/04-presentation-and-ui.md` |
| `UI units 10` | `docs/architecture/10-ui-composition-units.md` |
| `implementation-notes` | `docs/implementation-notes.md` |
| `Nuxt useAsyncData` | `docs/4.api/2.composables/use-async-data.md` |
| `development.md` | `docs/development.md` |
| `README.md` | `README.md` |

#### A〜G の完全な時系列

##### Trial A — 旧 Root（24イベント / Root 10、子 14）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 16:49:53 | root | `AGENTS.md` + `codex-orchestration` | — | 33,535 | 切断兆候 |
| 2 | 16:50:00 | root | `AGENTS.md` + `codex-orchestration` | — | 18,117 | 候補 |
| 3 | 16:50:08 | root | `designer.toml` + `reviewer.toml` + `AGENTS.md` + `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | 348-680 | 31,673 | 切断兆候 |
| 4 | 16:50:31 | child1 | `CQ execution 03` | 1-240 | 14,281 | 候補 |
| 5 | 16:50:36 | child1 | `AGENTS.md` + `architecture-rules` + `codex-orchestration` + `framework-rules` | 1-80 | 24,572 | 切断兆候 |
| 6 | 16:50:40 | root | `AGENTS.md` + `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | 348-511 | 16,352 | 候補 |
| 7 | 16:50:40 | child2 | `DESIGN.md` | — | 12,802 | 候補 |
| 8 | 16:50:42 | child1 | `architecture-rules` + `framework-rules` | 265-503 | 27,891 | 候補 |
| 9 | 16:50:46 | child2 | `AGENTS.md` + `codex-orchestration` + `presentation-rules` | 1-220 | 32,862 | 切断兆候 |
| 10 | 16:50:47 | root | `architecture-rules` + `presentation-rules` | 265-357 | 31,899 | 切断兆候 |
| 11 | 16:50:50 | child1 | `CQ execution 03` | 192-292 | 7,290 | エラー候補 |
| 12 | 16:50:52 | child2 | `AGENTS.md` + `codex-orchestration` + `presentation-rules` | — | 17,333 | 検索・部分参照 |
| 13 | 16:50:58 | child1 | `CQ execution 03` | 192-292 | 35,307 | 切断兆候 |
| 14 | 16:51:05 | child2 | `AGENTS.md` + `codex-orchestration` + `presentation-rules` | 722-790 | 27,929 | 切断兆候 |
| 15 | 16:51:18 | root | `DESIGN.md` + `CQ execution 03` + `UI 04` | 1-255 | 23,766 | 候補 |
| 16 | 16:51:37 | child2 | `UI 04` | — | 8,141 | パス言及のみ |
| 17 | 16:51:42 | child1 | `framework-rules` | 1-220 | 498 | エラー候補 |
| 18 | 16:51:44 | root | `coding-rules` + `framework-rules` | 130-250 | 26,319 | 候補 |
| 19 | 16:51:50 | child1 | `framework-rules` | 103-139 | 3,745 | 候補 |
| 20 | 16:52:05 | root | `AGENTS.md` | 512-574 | 8,039 | 候補 |
| 21 | 16:53:30 | child1 | `implementation-notes` | — | 8,436 | 候補 |
| 22 | 16:53:33 | root | `implementation-notes` | 1-150 | 11,757 | 候補 |
| 23 | 16:53:50 | root | `Nuxt useAsyncData` + `presentation-rules` + `UI units 10` | 1-100 | 20,740 | 候補 |
| 24 | 16:53:57 | child1 | `UI 04` + `implementation-notes` | 8-60 | 8,921 | 候補 |


##### Trial B — 短縮 Root（25イベント / Root 12、子 13）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 17:13:56 | root | `AGENTS.md` + `DESIGN.md` + `codex-orchestration` + `github-operations` | — | 32,633 | 切断兆候 |
| 2 | 17:14:06 | root | `DESIGN.md` + `architecture-rules` + `codex-orchestration` + `coding-rules` + `framework-rules` + `github-operations` + `presentation-rules` | — | 16,994 | 候補 |
| 3 | 17:14:14 | root | `DESIGN.md` + `architecture-rules` + `framework-rules` + `github-operations` | 1-300 | 25,822 | 切断兆候 |
| 4 | 17:14:20 | root | `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | 300-430 | 21,415 | 候補 |
| 5 | 17:14:43 | child1 | `AGENTS.md` + `codex-orchestration` | — | 20,348 | 候補 |
| 6 | 17:14:47 | child1 | `architecture-rules` + `framework-rules` | 1-155 | 27,809 | 切断兆候 |
| 7 | 17:14:50 | root | `architecture-rules` | 1-300 | 22,688 | 候補 |
| 8 | 17:14:53 | child1 | `coding-rules` + `CQ execution 03` | 1-170 | 29,238 | 切断兆候 |
| 9 | 17:14:54 | child2 | `DESIGN.md` | — | 13,162 | 候補 |
| 10 | 17:14:55 | root | `architecture-rules` + `presentation-rules` | 649-835 | 14,861 | 候補 |
| 11 | 17:14:57 | child2 | `AGENTS.md` + `codex-orchestration` | — | 20,711 | 候補 |
| 12 | 17:14:58 | root | `DESIGN.md` + `presentation-rules` | 469-790 | 26,224 | 切断兆候 |
| 13 | 17:14:58 | child1 | `CQ execution 03` | 207-300 | 12,160 | 候補 |
| 14 | 17:15:01 | child2 | `coding-rules` + `presentation-rules` | 1-218 | 29,241 | 切断兆候 |
| 15 | 17:15:04 | root | `DESIGN.md` + `coding-rules` | 1-27 | 32,581 | 切断兆候 |
| 16 | 17:15:07 | child2 | `presentation-rules` | 664-790 | 33,959 | 切断兆候 |
| 17 | 17:15:42 | child2 | `UI 04` + `implementation-notes` | 1-320 | 20,748 | 候補 |
| 18 | 17:15:44 | child1 | `CQ execution 03` | — | 275 | 候補 |
| 19 | 17:15:53 | child2 | `DESIGN.md` + `UI 04` + `implementation-notes` | — | 6,608 | パス言及のみ |
| 20 | 17:16:19 | child1 | `architecture-rules` | 1-160 | 12,552 | 候補 |
| 21 | 17:16:29 | root | `README.md` + `development.md` | 1-80 | 4,311 | エラー候補 |
| 22 | 17:16:38 | child1 | `CQ execution 03` | 205-290 | 6,491 | 候補 |
| 23 | 17:16:51 | root | `github-operations` | 35-100 | 7,499 | 候補 |
| 24 | 17:17:14 | root | `github-operations` | 1-34 | 9,358 | 候補 |
| 25 | 17:22:07 | root | `DESIGN.md` | 137-247 | 4,193 | 候補 |


##### Trial C — 短縮 Root（25イベント / Root 11、子 14）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 18:01:19 | root | `AGENTS.md` | — | 29,824 | 候補 |
| 2 | 18:01:26 | root | `codex-orchestration` | — | 18,259 | 候補 |
| 3 | 18:01:29 | root | `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | — | 26,335 | 切断兆候 |
| 4 | 18:01:34 | root | `reviewer.toml` + `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | 1-190 | 8,767 | 候補 |
| 5 | 18:01:55 | child1 | `AGENTS.md` + `codex-orchestration` | — | 20,348 | 候補 |
| 6 | 18:02:00 | child1 | `architecture-rules` + `coding-rules` + `framework-rules` + `CQ execution 03` + `UI 04` + `implementation-notes` | — | 27,485 | 切断兆候 |
| 7 | 18:02:06 | root | `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | — | 19,250 | 検索・部分参照 |
| 8 | 18:02:07 | child2 | `AGENTS.md` + `codex-orchestration` | — | 20,493 | 候補 |
| 9 | 18:02:08 | child1 | `architecture-rules` + `coding-rules` + `framework-rules` | 241-502 | 27,685 | 候補 |
| 10 | 18:02:13 | child2 | `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | — | 32,778 | 切断兆候 |
| 11 | 18:02:15 | root | `architecture-rules` | 1-189 | 32,360 | 切断兆候 |
| 12 | 18:02:16 | child1 | `coding-rules` + `framework-rules` | 1-48 | 22,133 | 候補 |
| 13 | 18:02:18 | child2 | `presentation-rules` | 1-218 | 19,845 | 候補 |
| 14 | 18:02:21 | child2 | `coding-rules` + `framework-rules` | 1-210 | 21,560 | 候補 |
| 15 | 18:02:22 | root | `architecture-rules` + `presentation-rules` | 419-538 | 24,439 | 候補 |
| 16 | 18:02:26 | child2 | `DESIGN.md` + `architecture-rules` | 175-225 | 15,143 | 候補 |
| 17 | 18:02:33 | root | `coding-rules` + `framework-rules` + `CQ execution 03` + `UI 04` + `implementation-notes` | 1-238 | 24,342 | 候補 |
| 18 | 18:02:37 | child2 | `UI 04` + `implementation-notes` | — | 17,930 | 候補 |
| 19 | 18:02:51 | child1 | `CQ execution 03` | 1-250 | 8,882 | 候補 |
| 20 | 18:03:34 | root | `DESIGN.md` + `architecture-rules` + `presentation-rules` | 189-221 | 14,528 | 候補 |
| 21 | 18:04:15 | child1 | `CQ execution 03` | 240-345 | 5,733 | 候補 |
| 22 | 18:04:25 | root | `github-operations` | 1-175 | 19,966 | 切断兆候 |
| 23 | 18:04:53 | root | `github-operations` | 43-75 | 8,374 | 候補 |
| 24 | 18:05:43 | child2 | `github-operations` | 1-170 | 14,817 | 候補 |
| 25 | 18:05:44 | child1 | `github-operations` | 1-145 | 12,989 | 候補 |


##### Trial D — 旧 Root（11イベント / Root 11、子 0）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 22:01:41 | root | `reviewer.toml` + `AGENTS.md` | — | 34,651 | 切断兆候 |
| 2 | 22:01:52 | root | `AGENTS.md` + `DESIGN.md` + `architecture-rules` + `codex-orchestration` + `coding-rules` + `framework-rules` + `presentation-rules` | — | 26,377 | 切断兆候 |
| 3 | 22:02:03 | root | `AGENTS.md` + `architecture-rules` | 350-669 | 44,678 | 切断兆候 |
| 4 | 22:02:08 | root | `architecture-rules` | 1-250 | 11,405 | 候補 |
| 5 | 22:02:14 | root | `AGENTS.md` + `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | 250-470 | 43,298 | 候補 |
| 6 | 22:02:23 | root | `DESIGN.md` + `presentation-rules` | 664-790 | 42,022 | 切断兆候 |
| 7 | 22:02:33 | root | `DESIGN.md` | 1-125 | 33,849 | 候補 |
| 8 | 22:06:04 | root | `UI 04` | — | 743 | 候補 |
| 9 | 22:07:46 | root | `framework-rules` | 1-230 | 9,507 | 候補 |
| 10 | 22:09:17 | root | `CQ execution 03` | 120-220 | 8,903 | 候補 |
| 11 | 22:12:37 | root | `implementation-notes` | — | 6,221 | 候補 |


##### Trial E — 短縮 Root（12イベント / Root 12、子 0）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 23:08:44 | root | `reviewer.toml` + `AGENTS.md` + `codex-orchestration` + `github-operations` | — | 33,439 | 切断兆候 |
| 2 | 23:08:50 | root | `DESIGN.md` + `codex-orchestration` + `github-operations` | — | 24,390 | 切断兆候 |
| 3 | 23:08:55 | root | `codex-orchestration` + `framework-rules` + `github-operations` | 145-230 | 21,367 | 候補 |
| 4 | 23:08:59 | root | `DESIGN.md` + `architecture-rules` + `coding-rules` + `framework-rules` + `presentation-rules` | 241-430 | 23,276 | 候補 |
| 5 | 23:09:02 | root | `architecture-rules` | 1-220 | 24,779 | 候補 |
| 6 | 23:09:08 | root | `coding-rules` + `presentation-rules` | 1-245 | 28,617 | 切断兆候 |
| 7 | 23:09:13 | root | `presentation-rules` | 664-760 | 22,330 | 候補 |
| 8 | 23:09:20 | root | `implementation-notes` | — | 36,400 | 切断兆候 / パス言及のみ |
| 9 | 23:09:25 | root | `implementation-notes` | — | 20,428 | 候補 |
| 10 | 23:10:29 | root | `codex-orchestration` | 124-146 | 2,886 | 候補 |
| 11 | 23:13:11 | root | `architecture-rules` + `coding-rules` | 221-264 | 14,469 | 切断兆候 |
| 12 | 23:15:39 | root | `CQ execution 03` | 208-288 | 16,670 | 候補 |


##### Trial F — 短縮 Root（13イベント / Root 13、子 0）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 23:55:00 | root | `reviewer.toml` + `AGENTS.md` | — | 36,440 | 切断兆候 |
| 2 | 23:55:05 | root | `DESIGN.md` + `architecture-rules` + `codex-orchestration` + `coding-rules` + `framework-rules` + `github-operations` + `presentation-rules` | — | 28,903 | 切断兆候 / エラー候補 |
| 3 | 23:55:11 | root | `DESIGN.md` + `architecture-rules` | 1-240 | 11,182 | 候補 |
| 4 | 23:55:14 | root | `framework-rules` | — | 17,175 | 候補 |
| 5 | 23:55:17 | root | `codex-orchestration` + `github-operations` | — | 22,974 | 切断兆候 |
| 6 | 23:55:25 | root | `DESIGN.md` + `architecture-rules` + `codex-orchestration` + `coding-rules` + `github-operations` + `presentation-rules` | 180-230 | 11,252 | 候補 |
| 7 | 23:55:29 | root | `architecture-rules` | 265-537 | 14,634 | 候補 |
| 8 | 23:55:34 | root | `presentation-rules` | 1-217 | 17,200 | 候補 |
| 9 | 23:55:38 | root | `DESIGN.md` + `coding-rules` | 1-192 | 26,260 | 候補 |
| 10 | 23:55:43 | root | `implementation-notes` | — | 36,447 | 切断兆候 / パス言及のみ |
| 11 | 23:57:39 | root | `CQ execution 03` + `UI 04` | 1-170 | 13,585 | 候補 |
| 12 | 00:04:08 | root | `implementation-notes` | — | 5,858 | 候補 |
| 13 | 00:06:27 | root | `presentation-rules` + `implementation-notes` | 65-150 | 9,386 | 候補 |


##### Trial G — 短縮 Root（14イベント / Root 14、子 0）

| # | 日時 JST | Agent | 文書参照候補（同じCall内は順序不明） | 行範囲ヒント | 結果文字数* | 判定／注意 |
|---:|---|---|---|---|---:|---|
| 1 | 00:30:12 | root | `reviewer.toml` + `AGENTS.md` | — | 10,576 | 候補 |
| 2 | 00:30:18 | root | `DESIGN.md` + `architecture-rules` + `codex-orchestration` + `coding-rules` + `framework-rules` + `github-operations` + `presentation-rules` | — | 27,733 | 切断兆候 |
| 3 | 00:30:29 | root | `DESIGN.md` + `codex-orchestration` | — | 29,042 | 切断兆候 |
| 4 | 00:30:37 | root | `architecture-rules` + `framework-rules` | 1-208 | 19,048 | 候補 |
| 5 | 00:30:41 | root | `DESIGN.md` + `presentation-rules` | 1-217 | 18,683 | 候補 |
| 6 | 00:30:55 | root | `coding-rules` | 15-48 | 35,294 | 切断兆候 |
| 7 | 00:31:29 | root | `architecture-rules` + `codex-orchestration` | 1-188 | 17,382 | 切断兆候 |
| 8 | 00:31:45 | root | `DESIGN.md` | 1-95 | 12,660 | 切断兆候 |
| 9 | 00:31:58 | root | `README.md` | — | 5,223 | エラー候補 |
| 10 | 00:33:24 | root | `github-operations` | 1-120 | 11,743 | 切断兆候 |
| 11 | 00:35:24 | root | `presentation-rules` | 664-721 | 12,769 | 切断兆候 |
| 12 | 00:36:13 | root | `implementation-notes` | 1-95 | 10,206 | 切断兆候 |
| 13 | 00:37:37 | root | `github-operations` | 140-179 | 10,951 | 切断兆候 |
| 14 | 00:38:24 | root | `DESIGN.md` | — | 26,392 | 切断兆候 |


---

\* 結果文字数は Tool Result 全体のテキスト長。文書本文のみに由来する数字ではなく、複数ファイルに配分できない。

#### 限界と解釈

- 本資料で判定できるのは **文書へのアクセス候補と時系列**、Tool Result テキストの存在、切断／エラーの文字列兆候、継承履歴の識別まで。各文書の取得成功・全文受信・モデルの理解は未確認。
- ひとつの Tool Call で複数ファイルを読んだ場合、呼び出し内の実行順序やファイル単位の終了状態を特定できない。複数 Agent の並列タイムスタンプも因果順序を表さない。
- 抽出対象が「認識された文書参照の候補」に限定されるため、間接的なファイル取得、別形式Tool、文書への無言の参照が除外されることがある。
- 試行 A/B/C における子 `child1/child2` の継承イベントの存在は、親の過去イベントがコピーされる場合があることを示す。コピーをその子の新規実行数に含めない。
- D/Gなどの「切断兆候」の差をRootのサイズだけで説明することはできない。Root初期インジェクションの32KiB上限と、個別 Tool Result の切断は別問題。
- このログには「文書を選んだ理由」「読み取った内容をレビュー判断に使ったか」は記録されていない。

**設計上の扱い:** 自動注入容量と Tool Result 切断は別の制約。Root を充実させる案も、Concept Map / Detail Owner の段階的読み込み案も、Quota pp と Review 品質を含む制約付きの次期比較で評価する。文書参照件数だけを削減成功の指標にはしない。
