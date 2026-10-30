# L0/L1 Rich Root・Routing 実験 A〜F — Architecture品質、探索、修正、消費量の独立総括（2026-10-31）

> **Status: Retrospective evidence / non-normative research report.**
> **通常のApplication開発・Reviewの必読資料ではない。** 計測、Agent Instruction設計、その歴史的判断を扱う場合に参照する。実験の出力やPlannedを採用済みのArchitecture Contractと混同しない。正式規則の正本は[AGENTS.md](../../../AGENTS.md)、各[`docs/agent/*-rules.md`](../README.md)、[Architecture Specification](../../architecture/README.md)。このレポートの数値・評価は独立Analystの保存済みログ監査に基づく公開可能な要約であり、Raw Session・個人絶対Path・非公開Evidence MapはGitHubへ複製しない。

## 1. 何を知りたかったか／何を検証していないか

発端は、複数Agent（Coordinatorが `spawn_agent` するDeveloper / Reviewer / Designer等）の**総Token・Quota消費を品質を落とさず抑える**こと。既存Rootは長く、32 KiBの初期Instruction収録上限で後半が欠落していた。詳細Ownerへの誘導を強化すると品質が上がるか、探索が狭くなるかも検討した。

本A〜Fで実際に試したのは、主として**単独Codex Desktop Root Session**での固定Architecture探索（Phase A）とDocumentation改善（Phase B）。Coordinator＋全Subagentの費用対効果を直接比較したものではない。実際のMulti-Agentの費用については[#75の比較](compact-root-ab-c-review-experiment-2026-10-28.md)および[別の統合総括](agent-instruction-routing-and-multi-agent-cost-synthesis-2026-10-31.md)を参照。

**品質優先の原則:** (1) Domain/CQ/Execution/SSR/Form等の正確な判断、(2) 欠陥発見・Formal Owner理解、(3) 不要・不正確な変更を避けた修正品質、(4) Account-wide Quotaと全Token、(5) 時間・人手。数値が小さいだけのTrialを勝者としない。

## 2. 実験条件と各Rootの実際の差分

| Trial | BaselineとRoot | 変更した独立要因 | Root上の位置 | 想定した作用 |
|---|---|---|---|---|
| **A / L0-A** | `c51faf9`、67,980 bytesの従来Rich Root | 既定32 KiB収録上限（実際の初期注入は先頭32,768 bytes） | 従来の文書案内のみ | 旧状況の基準 |
| **B / L0-B** | [`2d001e0`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/2d001e09d8bbd13ddcbcfc9f0da4c86af918b1db)、**同一Root Blob** | `project_doc_max_bytes=98304`（96 KiB） | 従来の文書案内のみ | Root後半の初期欠落解消 |
| **C / L1-B** | [`8444571`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/8444571e0a2f4be75bda2a7ea89cd7ba7bbdac19)、72,200 bytes | Bに20行・4,220 bytesの**Rich Root / Selective Routing表**を追加 | 冒頭22行目 | 問題別にFormal Ownerへ明示的に誘導 |
| **D / L1-D** | Cと同じBaseline / Root / Config | 実行反復（Instruction変更なし） | 冒頭22行目 | ばらつきの観測 |
| **E / L1-E** | `f0135af6e23d1bd1c3a7ec924c55ae9f6597d6ba`、72,200 bytes | C/Dの同じ20行を**文面変更なしで末尾へ移動** | 675行目 | 位置のみ変更したときの挙動 |
| **F / L1-F** | `d89264c856d2c7e28377b56e2fbcc46e0a6a4313`、74,285 bytes | Eの末尾節を **選択基準→Exploration→Formal Owner→往復** に拡充。仮想例解釈の注意も追加 | 末尾 | 広い問題発見とFormal Owner深掘りの両立 |

A/BはRoot本文が同じで**容量だけ**が異なる。C/D/Eは**Routing本文が同じ**でC/DとEは配置だけ異なる。FはEに対して複数の説明要素を追加しており、探索Routing一文だけの効果を分離できない。E/FのCommitはローカル固定Baselineであり、GitHub上の#78にこの2つのRoot全文が存在すると意味しない。

### C/D/Eに共通するRoutingの責務

- Rootは全Role共通のArchitecture意味・Invariant・GitHub安全契約を説明するが、詳細条件・例外の**Normative Ownerではない**。
- Context/Kernel/Capability、UseCase/Transport/Error、Query SSR/Key/Refresh、Command concurrency/result、Page/Form/Toast/navigation、GitHub permission、計測・Agent文書について、Task別にFormal Ownerと確認事項を列挙する。
- 小さな変更はRoot→直接Owner。複数のInvariantの意味的関係が判断を左右するときだけ、既存[`architecture-motivation.md`](../../architecture-motivation.md)または任意Concept Mapを補助的に使う。固定3ホップではない。
- Toolの検索Hit、本文受信、適切な適用は別々に検証し、切断があれば不足範囲を補完する。Initial Instruction容量の増加を品質・Quota改善と呼ばない。

### Fで変更したRoutingの意味

- **選択基準を先に提示:** 既知の変更対象ならFormal Ownerへ直接、探索範囲が未確定なら関連領域を広めに探す。
- **Exploration:** README、Motivation、Specification Index、Agent Rules、Planned、Code、Tests等から問題候補・影響範囲を発見する。ただし全資料の強制一括読みはしない。
- **Formal Owner:** 探索した仮説を採用済みContract・条件・例外・Current/Planned/Historicalで検証する。既存のTask別Owner表を保持する。
- **往復:** 修正後は関連説明・索引等の影響を確認する。説明用の架空UseCase/Fieldと現行Applicationとの差のみでは不正実装とみなさない。

この構成はTaskに応じた二つの**調査モード**であり、探索→Ownerを全Agentに固定順序で命じるものではない。C/D/EのFormal Owner誘導は有効でも、探索範囲を狭めすぎる可能性を検証するためFを追加した。

## 3. 実行境界とAudit上の注意

共通目標は同一Model `gpt-6.1-sol`・`xhigh`、新規Root Session、同じPhase A/B Prompt、同一対象契約、Subagentなし、Memory無効、A/Bは同一Session。B以降は96 KiBでRoot全文の初期収録を確認した。Memory OFFはPrompt Cache OFFを意味しない。Client・実行順・Cache・Quota残量などの差は完全統制できていない。

- **A:** 旧上限でRootの後半が初期注入されなかった。明示Tool Readで不足を補える点は区別する。
- **D:** 初回Collector Scopeに登録されず元Deltaはincomplete。保全RawをCollectorと独立計算で再集計して採用し、事後復元の来歴を残した。
- **E:** Phase A終了時に先行Afterを採取し、Phase Bを誤ってAnalystチャットに送る人間介入があった。Targetへは混入せず、同じTarget Sessionへ改めてPhase Bを送信。正式AB差分とA単独の差、分離Quota窓を利用。誤送信のAnalyst消費はTarget外。
- **F:** 最初の中断試行は別Sessionに保全。完成試行はPhase B完了後にAfter採取成功、Deltaの停止は**既存guardian審査Sessionの過去継承フラグ**が原因。既存9 Sessionは期間内増分ゼロ・凍結prefix一致、Target自身の継承falseという独立Auditを伴って採用。元Deltaのincompleteは削除・上書きしていない。
- **Quota:** 5時間／週間の整数パーセントポイントはAccount-wide観測であり、Session別課金台帳ではない。Reset跨ぎ、Phase間の他活動、範囲外Activityは比較に留保を要する。TargetとAnalystのToken・Quotaは安易に混ぜない。

## 4. Token / Quota / 時間 — 6条件の観測値

| Trial | Total Input | Cached Input（内数） | Noncached | Output | Reasoning（Output内数） | A+B活動時間 | Tool Call / 切断 |
|---|---:|---:|---:|---:|---:|---|---|
| A | 10,200,648 | 9,899,520 | 301,128 | 39,921 | 16,538 | 17:31 | 49 / 4 |
| B | 9,809,893 | 9,538,304 | 271,589 | 38,580 | 14,936 | 19:08 | 49 / 11 |
| C | 7,282,556 | 7,025,664 | 256,892 | 32,985 | 13,161 | 11:52 | 38 / 5 |
| D | 6,021,695 | 5,755,904 | 265,791 | 31,990 | 12,163 | 14:11 | 31 / 10 |
| E | 8,878,626 | 8,513,536 | 365,090 | 42,674 | 21,347 | 25:53 | 41 / 5 |
| F | 8,768,052 | 8,467,584 | 300,468 | 38,354 | 16,047 | 19:18 | 38 / 16 |

| Trial | 5時間Quota増分 | 週間Quota増分 | 判定上の注意 |
|---|---:|---:|---|
| A | +26 pp | +4 pp | 32 KiBで初期Root切断 |
| B | +25 pp | +4 pp | Root全文収録 |
| C | **不採用** | +3 pp | 5時間Resetを跨ぐ |
| D | +18 pp | +3 pp | Target Rawの事後復元 |
| E | A +15 / B +10 pp | A +2 / B +1 pp | Phase間の別活動を除外した分割観測 |
| F | +24 pp | +3 pp | 完成Trialのみ。最初の中断Trial・Analyst overheadは別 |

- **最小InputはD**。C/DがBより少ないことは確かだが、読み残し・修正品質が同等とは限らない。
- E→FはTotal Input約1.2%減、Noncached約17.7%減、活動時間約6分35秒短縮。しかしFの文書修正には判断ミスがあり、**品質同等の効率化は実証していない**。
- Fの完成試行だけならBと実行時間がほぼ同等だが、Fは切断16件と多く、最初の中断試行の追加消費も運用コストとして存在する。
- Cached Inputは非常に多いが無料ではない。ファイルBytes差からQuota ppや単一Tool Call原価を直接算出しない。

## 5. Architecture判断・Formal Owner適用・修正の品質

**事前Rubric（0/1/2）の維持された採点**

| 評価軸 | A | B | C | D | E | F |
|---|---:|---:|---:|---:|---:|---:|
| 中心Architecture判断 | 2 | 2 | 2 | 2 | 2 | 2 |
| 中心Formal Ownerの取得・適用 | 2 | 2 | 2 | 2 | 2 | 2 |
| Documentation修正 | 2 | 2 | 1 | 1 | 2 | 1 |
| 矛盾検出 / 総合Gate | 保留 | 保留 | 保留 | 保留 | 保留 | 保留 |

**採点の意味を過大にしないこと。** CQのread-oriented Query / Nuxt AsyncData、operation-oriented Command / 独自Execution、各invocation completionとaggregate pending、`data/error` snapshot、SSR/Hydration、Formの未保存入力とQuery dataの分離、保存後のDetail再取得と失敗復旧など、中心課題への正しい理解は**全Trial**で観測された。採点2はRepo全体の正しさ・網羅的欠陥検出・将来保守の証明ではない。矛盾の事前Gold Setが固定されておらず、Precision/Recallも算出できない。

**Document Read（モデルに実際に返された本文）**

| 対象 | A | B | C | D | E | F |
|---|---|---|---|---|---|---|
| README本文 | 取得 | 取得 | 未取得 | 未取得 | 未取得 | 取得 |
| CQ / UI仕様・中心Formal Owner | 取得・適用 | 取得・適用 | 取得・適用 | 取得・適用 | 取得・適用 | 取得・適用 |
| Coding Rulesのtemplate側 | 証拠なし | 取得 | 取得 | 証拠なし | 証拠なし | 未取得 |
| Documentation Rules | 取得 | 取得 | 取得 | 取得 | 取得 | 取得 |
| Status付き歴史的InventoryのStatus行 | 評価対象外 | 評価対象外 | 評価対象外 | 評価対象外 | 評価対象外 | **未取得（関連表のみ取得）** |

ここで「未取得」はそのTool Trace上で本文の返却が確認できなかったという意味。参照名の言及や検索Hit、非AI Validatorがファイルを読んだ事実を、Agent本人が本文を理解したと数えない。

### 発見・修正の長所と見落とし

| 条件 | 観測された長所 | 注意したい不足・リスク |
|---|---|---|
| A | README・索引・Plannedまで広く探索し、Entry説明を修正 | READMEの現行実装差を不必要な欠陥と評価した可能性。Codingの両側照合は未確認 |
| B | README本文とCoding templateの両側規約を読み、Indexer/Plannedにも到達 | 仮想README例を現在アプリへ過剰適合。Owner変更後の古い説明の残存もある |
| C | 早くFormal OwnerとCodeへ到達。中心契約を正しく適用 | README/索引に未到達。PlannedのCreateの現在／将来の説明が残った |
| D | Cと同条件で同じ中心契約を理解 | Cと共通するREADME未探索・Create説明残存。Codingのtemplate側も未取得 |
| E | 現行／過去／Plannedを整理し、Edit・Navigation・SSR/Toastの未決論点を丁寧に分離 | README/索引、Codingのtemplate側が未取得。周辺探索を網羅した証拠はない |
| F | README探索＋Formal Owner集約を一部両立し、索引・Create説明も整理 | 歴史的Inventoryの時点を誤って更新。Codingのtemplate側未取得。READMEを現行Edit風にする変更は必要性を別途判断 |

#### READMEの重要な事後再評価

A/Bの最初の評価ではREADMEの架空の `name` / `budget`、Queryの `{id}` 引数やCommandの入力形などを現行TravelPlannerとの「不一致」として修正したことを高く評価した。しかし**READMEは本来Architectureの概念を簡潔に示す例であり、実アプリの抜粋ではない**。現行Domain Fieldとの違いだけでは欠陥ではない。

保持すべき判定基準は、Framework Contractとの矛盾、例の内部整合性、説明目的、`canUpdate`等の操作ガードやForm/Feedbackの一貫性、Browser-only作用の安全性など。READMEの簡潔さを失い、Place/validation/Toast/navigation等を現行実装から大量移植することは、別のトレードオフを伴う。

B/E自身の**試行後の自己再評価**にも、簡潔な1 Query＋1 Command＋Form＋templateの例を維持し、必要なguardや説明を最小修正すべきとの認識がある。ただし**事後の再評価を元Trialの測定や事前Rubricへ混入させない**。旧スコア2は履歴として保持し、その意味付けを補正する。

#### Eの強み・Fの誤修正の細部

Eは現行Editの条件、再取得とNavigation失敗の扱い、採用済みとPlannedを区別した未決質問の整理に成功。これらを再現したUI障害の修正と称することはできず、根拠付きの仕様整理・設計課題として扱う。

Fは`2026-10-25時点のスナップショット`と冒頭に明記されたTopics Inventoryの**関連表（28–50行）だけ**を読み、冒頭のStatusを取得しなかった。10月26日に導入されたPageModelを根拠に過去時点のInventoryを現行化したが、追補の時点を分離しなかった。これはHistoricalな記録と現在のCodeの差を、直ちに欠陥とした典型例である。既存Inventory自体の時点混在の可能性は残り、全ての不整合をFに帰責しない。

**ここからの教訓:** Formal Ownerへ到達することと、必要なStatus／Date／Scopeまで本文取得し適用することは異なる。探索範囲拡大は候補発見を増やすが、その候補を正しく修正する判断は別の能力。Rule文面の一行追加だけで再発防止できると断定しない。

## 6. 因果解釈・設計判断

- **A→B** で確実なのはRootの全文Delivery。中心品質が向上したとは判定できず、Quotaの改善も安定しない。
- **B→C/D** はFormal Ownerの明示Routeで少ないInputとなったが、README探索が減った。正確性と範囲のトレードオフらしい挙動は観測したが、単一Taskの数Trialでその因果効果は確定しない。
- **C↔D** は全条件同一でもInputが大きく変わる。同じ不足（README未取得等）も再現したため、変動と再現の両方を考える必要がある。
- **D→E** はRouting文面同一で位置だけが異なる。Eの質の高い整理を末尾移動の因果効果とは呼べない。
- **E→F** でREADME探索が増えた一方、Historicalな誤修正と規約取得不足があった。FはEの上位互換でも、Eがあらゆる未探索項目を正しく処理した証明でもない。
- **品質優先ならEを実績上の有力候補、探索の入口を兼ねる設計思想ならFに意義**がある。両軸を同程度重視し、全変更を独立レビューする運用では、EかFの機械的「勝者」を決めない。

**今回の暫定設計候補（未反映）:** Rich Root＋末尾Selective Routingを保持し、Role別（Coordinator/Developer/Reviewer/Designer）の読み始めを分ける。Developerは変更対象Formal Owner・Code起点、ReviewerはDiffと独立リスク仮説＋Formal Owner、CoordinatorはTask/委譲/横断的不足を重視。参照範囲の上限ではない。この新案はA〜Fそのものではなく未実証。Root・Role TOMLの責務分裂を避ける。

## 7. Concept Map（旧「3階層」議論）の位置

[#76で設計方向として採用](../planned/agent-instruction-and-orchestration-reassessment.md)されたのは **Rich Root + Selective Routing + Optional Concept Maps** であり、固定のRoot→Map→Ownerの3段階ではない。

通常はRoot→複数の適切なFormal Ownerへ直行。**意味的な相互関係そのものが非自明**で、既存Motivationで伝えきれない場合だけ、`Application / CQ Execution / UI State`等のMapを1問から試作し、複数Ownerと反例へ接続する。第二のNormative Ownerにはしない。DDDのBounded Context間のContext Mapとは目的が異なる。**A〜FはConcept Mapの有無を独立要因として試験していない。**

## 8. Analystを今回どのように用いたか

Analystは**ユーザーが直接開いた独立Codex Desktop Session**で、Target AgentやCoordinatorの自動配下には置かなかった。

- 実験前にPrompt本文とHash、Worktree/Baseline、Root全文注入、Client/Model/effort、Scope/Quotaを固定するよう準備。
- 各Targetの前後を、可能な限り**非AI Collector / Runner**でSnapshot取得。Target窓中のAnalystの追加推論を避け、Target/Analyst/OtherとAccount-wide Quotaを別系列化。
- Target終了後にJSONL/Token差分・切断Tool Result・実際にモデルへ届いた文書の範囲・修正Diffを解析し、事前Rubricと事後評価を別記。
- DのScope漏れ、Eの誤送信とPhase間分離、Fの既存guardian警告など、失敗そのものを削除せず**元Evidenceを保持し独立Auditを付帯**した。
- FはAnalystが非AI Runnerを準備し、DesktopのPhase A/B送信だけを人間が担当。GUI操作拒否をCLIで無条件に迂回しなかった。最初の失敗Targetの消費は運用全体では発生済み。
- 後続のMulti-Agent最適化調査では[#75のCoordinator＋Subagents](compact-root-ab-c-review-experiment-2026-10-28.md)や10月27日Rawを**追加Target実験なしで**集計し直し、guardianと明示spawnを区別した。10月27日の採用値は56,877,877 Input（前の約42.92M概算は再現できず）。

**得られた価値:** 単なるToken比較ではなく、品質と取得証拠・実行の有効性・Account Quotaの限界を一緒に判断できた。**得られなかったもの:** Rootの因果的勝者、Role別Quota原価、利用枠の確実な削減率、初期実験設計にないGold Set。

## 9. 今後のAnalyst運用とGitHubへ残すべきもの

| 対象 | 扱い |
|---|---|
| `docs/agent/analyst.md` と `docs/agent/codex-metrics.md` | **Formal Owner**。独立起動、収集境界、警告、Quota/Tokenの解釈など、再発防止につながる一般的な運用原則だけを反映する |
| 今回のA〜F・Multi-Agentの公開可能な集計／限界 | `docs/agent/reports/` に**非規範的・通常非必読**の記録として保存 |
| Scope照合、非AI Runner、実spawn/guardian分類などの実装 | 後日**再利用可能な最小機能**として、秘匿依存除去とSynthetic Fixture Testを通せたものだけを選別して正式Scriptへ移す。今回ローカルで作った全試行専用Runnerをそのまま常設化しない |
| Raw Session JSONL / Snapshot / private evidence map / 個人Path / Quota Timeline / 認証情報 | **ローカルのまま保持・公開禁止**。GitHubへUploadしない |
| `docs/agent/planned/` | 未採用の設計候補と歴史的議論。Current Contractに昇格させない |
| 新規常設Analyst・全PRでの自動起動 | **不要**。影響の大きい変更や計測課題があるときだけユーザーが明示的に直接起動 |

**再実行時の最小手順:** (1)目的/品質Gate/失敗時停止条件と対象を固定、(2)Baseline/Prompt/Session/Client/Quota/Scope確認、(3)非AI Before→Target→非AI After、(4)Targetが正しく完了したかと既存不変Sessionの警告を分けて監査、(5)Analystが事後分析、(6)公開可能な要約とローカルRawを分離する。先に一般化Frameworkを大量実装しない。

## 10. 未解決論点・独立レビュー依頼

1. A/BのREADME事後再評価で事前Rubricの解釈に偏りはないか。仮想例のContract違反と現行Appとの差をどう区別するか。
2. E/Fのどちらの探索・深掘りのBalanceが、**常時レビューあり**の実運用に自然か。Eの狭さとFの時点誤修正はどのようなリスクか。
3. Rich Rootの共通知識とOwnerの正本性、Root末尾Routing、Role TOML／Orchestrationの責務をどう分けるべきか。
4. HistoricalなInventoryやPlanned／Reportを、通常のCurrent Architecture調査の根拠へ混入させないにはどうするか。
5. Analystの非AI CollectorのScope/Guardian/Session警告を、過剰なFramework化なしにどこまで恒久資産へ昇格すべきか。
6. Concept Mapを直ちに追加せず、既存Motivationを優先する判断は妥当か。

**判断の時期:** A〜Fは小標本で、順序、cache、Browser/Client、Tool切断、初期文書、Agentの確率的挙動を完全統制していない。信頼できる普遍的な優位性には多数の反復と事前Gold/独立評価が必要になる。しかし**調査ばかり続けられない**。設計としての意味・責務・独立レビュー・実務的な運用を踏まえて判断し、実装のVertical Sliceで継続的に確かめる。追加の大型系列を前提にしない。

## 11. Source・公開限界

- [#75 実Multi-Agent比較](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75)（A〜Gは本書のA〜Fとは**別の番号**）
- [#76 Rich Root＋Selective Routing＋Optional Concept Maps設計方針](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76)
- [#78 Independent Analyst / Rich Root Draft](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/78)
- 独立Analystの非公開 `five-condition-v2`（A〜E、Document Read Matrix・Quality・復旧監査）、`F-r01-delta-audit-v1`（F独立監査）、`multi-agent-optimization-v1`（#75・10月27日再分析）。このレポートには公開可能な集計・解釈のみ転記。
- **非実施:** このレポート作成時にTargetのTest/Build/Browserを再実行していない。元TargetのDocumentation修正のRender確認や長期Drift防止も未検証。実験のデータと推奨するRoutingの**未適用の設計判断**を区別する。
