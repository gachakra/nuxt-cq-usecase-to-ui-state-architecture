# Agent Instruction Routing と Multi-Agent Cost — 実験総括・設計判断のための資料（2026-10-31）

> **Status: Evidence synthesis / Decision proposal — 未採用の運用候補を含む。**
> 本書は #75、#76、#78 に関連する実測・独立分析を統合し、次の設計判断について別視点からレビューを受けるための資料。**Rootの最終選定、Role別Routing、Concept Map追加、Token/Quota削減効果は本書では確定しない。** 正式規則の正本は各Formal Owner。既存の歴史的な計測結果・Planned記述を事後的に書き換えない。

## 1. 動機と判断の前提

本来の目的は、**Coordinatorが `spawn_agent` でDeveloper / Reviewer / Designerなどを協働させる際、Architecture品質と独立レビューを保ちながら、Coordinator＋全Subagentsの合計TokenとCodex 5時間／週間Quota消費を抑えること**。

Rootのサイズだけを減らすこと、Agent数を減らすこと、個々のTrialで最小Tokenを記録すること自体は目的ではない。通常の開発では**Reviewerによるレビューを必ず行う**。その独立判断・必要なFormal Owner確認・固定SHAでの検証は削減対象にしない。

**ここまでの判断:** Rich Rootを維持し、Taskに応じて正式Ownerを選ぶSelective RoutingをRoot文末に置く構成を暫定候補とする。さらにCoordinator / Developer / Reviewer / Designerで**探索の入口と目的**を変えるRole-oriented Routingを検討する。ただしRole別に参照可能な文書を制限しない。これは**実測により優位が証明された最終契約ではなく、レビューを受ける設計案**である。

## 2. #75：短縮RootによるMulti-Agent実運用比較

固定PR #72のReviewについて、旧Root（67,227 bytes）と短縮Root（10,125 bytes）を比較した。A/B/CはCoordinator委譲、D/E/F/GはReviewer直接依頼。Browser/Approval、検証Scope、対話数などが異なる探索的7試行であり、同条件の7反復ではない。

| #75 Trial | 方式 | Root | Root＋検出子Session | 独立した明示spawn | Total Input | Noncached Input | 5h / 週Qu​ota増分 |
|---|---|---|---|---:|---:|---:|---|
| A | Coordinator | 旧 | 1＋4 | 2 | 11,200,485 | 430,693 | +24 / +4 pp |
| B | Coordinator | 短縮 | 1＋4 | 2 | 13,043,818 | 414,442 | +27 / +4 pp |
| C | Coordinator | 短縮 | 1＋5 | 2 | 21,993,466 | 636,922 | +40 / +6 pp |
| D | Reviewer直接 | 旧 | 1＋1 | 0 | 10,804,963 | 272,483 | +18 / +3 pp |
| E | Reviewer直接 | 短縮 | 1＋1 | 0 | 14,808,785 | 320,593 | +23 / +4 pp |
| F | Reviewer直接 | 短縮 | 1＋1 | 0 | 12,188,372 | 312,404 | +21 / +3 pp |
| G | Reviewer直接 | 短縮 | 1＋1 | 0 | 10,515,289 | 265,817 | +18 / +3 pp |

- 短縮Rootでは初期Instructionの32,768 bytes切断を避け、全文収録を観測した。**全文Deliveryの成立**と**適切な読解・品質・Quota削減**は別の主張。
- Coordinator A→Bの5時間枠は **+24→+27 pp**、直接Reviewer D→Gは **+18→+18 pp**。**Root短縮による安定したQuota節約は確認できない。**
- D〜Gの明示spawn 0件なのに子Session 1件という観測を、業務Reviewerの新規spawn数と同一視しない。後続分析でguardianによる承認審査Sessionを区別した。A/B/Cの過去の「Delegation Call 5件」と独立spawn数2件も混同しない。
- 品質の厳密なGold Setはなく、Browser障害・承認・検証したviewport等が異なる。Gが指摘しなかった項目を「欠陥なし」とみなさない。

根拠：[#75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75)、[公開レポート](compact-root-ab-c-review-experiment-2026-10-28.md)。

## 3. #78のL0/L1：Instruction容量・Routing・Documentation判断の比較

A〜FのRoot差分、Document Read Matrix、修正の正確性・見落とし、README事後再評価、D/E/Fの監査、Analyst活用方法については、[A〜F詳細レポート](rich-root-routing-l0-l1-abcdef-experiment-2026-10-31.md)を参照。**これは設計・計測Review用の非規範資料であり、通常のApplication作業のMust Readではない。**

こちらのA〜Fは**#75のA〜Gと別系列**。主に新規Codex Desktop Root Sessionで、CQ / SSR / Form / Commandに関するArchitecture探索とDocumentation修正を行った。通常のCoordinator＋Subagents運用の比較ではない。

| 条件 | Initial Root | 差分 | Input | Noncached | Output | Reasoning（Output内数） | A+B活動時間 |
|---|---:|---|---:|---:|---:|---:|---|
| A | 67,980 bytes | 32 KiB収録上限 | 10,200,648 | 301,128 | 39,921 | 16,538 | 17:31 |
| B | 67,980 bytes | 同一Root・96 KiB収録 | 9,809,893 | 271,589 | 38,580 | 14,936 | 19:08 |
| C | 72,200 bytes | BにFormal Owner Routingを**冒頭追加** | 7,282,556 | 256,892 | 32,985 | 13,161 | 11:52 |
| D | 72,200 bytes | Cの同一条件再試行 | 6,021,695 | 265,791 | 31,990 | 12,163 | 14:11 |
| E | 72,200 bytes | C/Dの同じRouting節を**末尾へ移動** | 8,878,626 | 365,090 | 42,674 | 21,347 | 25:53 |
| F | 74,285 bytes | 末尾にRoute選択／Exploration／Formal Owner／往復を明示 | 8,768,052 | 300,468 | 38,354 | 16,047 | 19:18 |

**結果と注意点**

- 中心Architecture判断とFormal Owner適用は全条件で良好（事前Rubricはいずれも2）。Document修正はB=2、C/D=1、E=2、F=1という旧採点だが、事前Gold不足があり、合計・矛盾検出は保留。
- BはREADMEおよびCoding Rulesのtemplate側まで探索。EはOwnerに基づくCurrent / Plannedの整理が丁寧。FはREADME探索とOwner確認を一部両立した一方、**10/25時点と明示された歴史的InventoryのStatus行を読まず、後日の実装に合わせて更新**した。
- BでREADMEの仮想Field・UseCase引数と現行アプリの違いを欠陥扱いした部分は事後再評価で過大とされた。仮想例は**説明目的・正式Framework契約・内部整合**で評価し、現行実装との差を自動的に誤りとしない。
- EのQuality優位とFの探索範囲拡大は両方観測されたが、**Eが未探索Inventoryを正しく直せたと証明したわけでも、Fの誤修正がExploration Routingの因果的欠陥と証明されたわけでもない**。
- FはEより短時間・低Output/Reasoningだが、5時間QuotaはE相当+25pp、F+24pp、週間はいずれもおよそ+3ppで、**品質同等のコスト節約を実証していない**。Fの最初の中断試行の消費は表の完成Trialに含まれない。
- Dは事後Session復元、EはPhase間の別活動、FはDelta停止後の独立監査採用と、計測に固有の制約がある。Fの警告は既存guardianに由来し、対象A/Bそのものは完了していた。

**重要:** #78のGitHubブランチ上のRootは冒頭Routing版（C/D由来）であり、**末尾RoutingのE、Hybrid Fのローカル試行結果をこの報告だけでGitHubのAGENTS.mdへ適用したことにはならない**。

根拠：#78の[固定Baseline Commit](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/8444571e0a2f4be75bda2a7ea89cd7ba7bbdac19)、独立Analystの非公開A〜F比較記録およびF監査レポート。Raw Session・個人ローカルPathは本Repositoryへ転載しない。

## 4. 10月27日の大量消費をRaw再集計した結果

過去の約42.92M Inputという概算は現在のSourceから再現できず、後日の完全SnapshotとRaw 30分Bucketの一致から**56,877,877 Total Input / 1,082,421 Noncached Input**を採用した。観測されたAccount-wide 5時間/週間使用率増分は**+95/+15 pp**（厳密なRole別消費・課金原価ではない）。

| Role / 種別 | Input構成比 | 解釈 |
|---|---:|---|
| Developer | 47.2% | 長い実装・調整の反復 |
| Coordinator | 29.7% | 横断探索・統合・Tool出力・Browser等 |
| Reviewer | 15.0% | 独立検証・レビュー |
| guardian（業務Role未割当） | 8.1% | 承認審査の内部Session。業務Agentと混同しない |

この30分窓の独立した明示spawnは**1件**。全体の子Session数・承認審査Session数・`send_input`等の呼出回数を、追加の業務Agent起動人数へ機械的に換算しない。Role別Quota配賦や、Tool Call単位の厳密なToken原価は定量化できない。

根拠：独立Analystによる `multi-agent-optimization-v1` 再分析（Raw検証・公開不可の識別情報はローカル保持）。

## 5. Multi-Agent最適化に関する現在の結論

**優先候補はRoot短縮・Reviewer削減ではなく、既存のOrchestration規則を実行時に確実に適用すること。**

1. **Tool出力の段階取得:** GitHub APIや巨大Diff・Job Logsの全文を無条件に出さず、SHA/Tree/Status/必要Hunkなどを先に抽出。根拠不足なら追加取得し、切断を放置しない。
2. **検証PreflightとEvidence Handoff:** Node/lockfile/依存/生成物/localhost能力を事前に把握し、SHA・Tree・環境・検証Scope・結果・未確認を簡潔に共有。Reviewerが必要な独立検証を省く免罪符にしない。
3. **Session継続の個別判断:** 同じPRのFollow-upでScope、最新HEAD、独立性、履歴汚染、Compactionを確認し、既存Session継続と新規起動を選ぶ。常時Reuseも常時新規も義務化しない。
4. **必要なRoleだけ起動:** Independent Reviewerは維持。DesignerやExplorerはTaskに意味があるとき起動し、単純にAgent数を消費の原因とみなさない。
5. **測定の区別:** 実spawn / 活動Session / guardian / 継承履歴 / 期間内不変Session / Analyst overheadを分ける。Quota ppはAccount-wide観測値。

**観測された改善可能性と、削減率が実証されたことを区別する。** Handoff本文の冗長量、個別Tool操作の原価、各候補のQuota改善率は定量化不能。Reviewerが自ら正式契約とCodeを読むことは、不要な重複とは認定しない。

既存Owner：[`codex-orchestration.md`](../codex-orchestration.md)、[`codex-metrics.md`](../codex-metrics.md)、Role TOML。Analystの未適用差分は**変更案**であり、すでに確立した効果と混同しない。

## 6. 次のInstruction設計候補：Rich Root＋末尾Routing＋Roleによる入口の違い

**暫定判断:** Rich Rootの共通意味・安全Invariantを残し、末尾のSelective RoutingをFormal Ownerへの案内に使う。Role別Routingは**文書の閲覧権限を分けるものではなく、初期の問いと探索順を調整する案**。

| Role | 主な入口 | 深掘り・品質上のガード |
|---|---|---|
| Coordinator | Task意味、影響範囲、必要Role、関連Ownerへの入口 | 横断的リスク・未検証を把握。専門Agentの全調査を無条件に再演しない |
| Developer | 要求・変更対象・Formal Owner・実装/Tests | 影響範囲と他Ownerの契約を確認して実装 |
| Reviewer | 固定PR Diffと変更目的から独立したリスク仮説、Formal Owner | 他Agentの結論に同調せず、必要な周辺Contract・Regressionを独立検証 |
| Designer | DESIGN.md、UI/Presentation Owner、実画面 | Form/Execution接点を確認し、Application意味変更はDeveloperと調整 |

**各Roleとも必要ならExplorationとFormal Owner確認を往復できる。** 委譲先のHandoffは参照の入口であって、Normative SourceやReviewer独立判断の代用品ではない。必要な正式契約と権限規則は各Roleが確認する。

このRole別Routing、末尾E配置、Fの探索概念のどの部分が費用や品質に寄与するかは実証していない。**実際のRootとRole TOMLの変更は、独立レビューの後に別途判断する。**

## 7. Concept Mapの現状と扱い

[#76で採用した文書設計方針](../planned/agent-instruction-and-orchestration-reassessment.md)は、**Rich Root + Selective Routing + Optional Concept Maps**。固定3ホップは要求しない。

- 通常は **Rich Root → Formal Owner** へ直接進む。
- 複数Invariantの**意味的関係**が判断を左右し、既存[`architecture-motivation.md`](../../architecture-motivation.md)で不十分な場合のみ、**Concept Map → 複数Formal Owner** の任意経路を検討する。
- 初期候補は **Application / CQ Execution / UI State**（SSR、Query/Command、Form、Watcher、State Lifetime、Error等）および **Context / Domain Ownership**（Context、Kernel/Capability等）。
- Bounded Context間の統合関係を表すDDDのContext Mapとは目的が異なる。Concept Mapは**Architecture概念間の判断・責務上の関係**を補助説明するもの。
- Mapを新設・試作するなら、まず一つのCentral Question、関係が必要な理由、Invariant/反例、複数Formal Ownerリンク、Non-goalsだけに絞る。説明のための重複は許容しても**第二のNormative Ownerにはしない**。

**現在は未実装・効果未検証。** 今回の報告やRouting採用のためにMapを先に作る必要はない。

## 8. なぜ追加の大規模実験ではなく判断へ進むか

A〜Fの単体試行と#75の7試行は、Client、Browser、Approval、タスクScope、Agent構成、Cache、順序、追加対話、Guardian等の交絡を完全には分離できていない。実効的な品質優位とQuota削減を統計的に見極めるには、同一条件で**相当数の反復**と事前Gold/品質Gateが必要になる。

しかし、限られた開発時間を調査だけに使い続けることも合理的でない。**最終的には正確性・独立レビュー・明示的責務・横断探索・保守性・運用コストのトレードオフを引き受ける設計判断**が必要である。今回の集計は、その判断の根拠・不確実性・棄却してよい仮説を可視化するもので、最適解の証明ではない。

今後はまず実際のVertical Sliceで運用し、明確な品質低下や不要な消費が現れた箇所を局所的に修正する。追加の大型A/B系列はこの資料だけを理由に開始しない。

## 9. 独立レビューで確認したい問い

このレポートを読んだ別のArchitect / Reviewerには、**こちらの暫定結論に同意する前提なし**で、次の点を検討してほしい。

1. RootをRichに保ち、Routingを文末に置く判断は、観測結果と保守性に照らして妥当か。初期注入の切断や変更への追随に問題はないか。
2. DeveloperのFormal Owner起点とReviewerの独立したDiff／リスク起点は適切か。Coordinatorの調査削減が見落としを増やさないか。
3. Root・Role TOML・Orchestration Ownerの責務の所在に二重Contractや意味的Driftが生じないか。
4. FのInventory誤修正、BのREADME過剰適合をRouting文面で抑制できるのか。それともDocument取得・検証行動の問題か。
5. #75と10月27日ログから本当に根拠がある最小運用改善はどれか。既に正式Rulesにあるものを新規施策として数えていないか。
6. Concept Mapを今は作らず、具体的な横断判断が見つかった場合だけ追加する方針でよいか。

**レビューに先立ちRoot/Role TOMLの実装はしない。** 独立意見を受け、必要な範囲だけ設計変更する。

## 10. Evidence / Source of Truth と公開範囲

- [#75 Multi-Agent短縮Root比較](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75)と[詳細レポート](compact-root-ab-c-review-experiment-2026-10-28.md)
- [#76 文書構造の設計方針](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76)／[Planned §13・§15・§16](../planned/agent-instruction-and-orchestration-reassessment.md)
- [#78 Analyst / Rich Root実装・検証用Draft PR](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/78)
- 独立Analystの非公開 `five-condition-v2`、`F-r01-delta-audit-v1`、`multi-agent-optimization-v1`。公開可能な集計と限界だけを本書に引用。

Raw Session JSONL、Session ID、個人絶対Path、未公開Quota Timeline、認証/Approval内容、private evidence map、Raw Tool出力は**GitHubに追加しない**。Token集計・Quota使用率は請求台帳や因果的な節約額ではない。正式ArchitectureとAgent運用Contractを変更する場合は、該当Formal Ownerを別途改訂・レビューする。
