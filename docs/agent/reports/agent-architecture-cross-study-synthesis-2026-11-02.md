# Agent Architecture 横断計測総括と今後の運用方針（2026-11-02）

> **Status: Evidence synthesis / non-normative retrospective.**
> 本書は2026年10月までのInstruction・Multi-Agent計測と、PR #66の実開発観測を横断して、判断材料と今後の軽量な観測方針を整理する。新しい必須Operationや採用済みArchitecture Contractを定める文書ではない。
> 通常のApplication開発・ReviewのMust Readにはしない。正式なAgent運用は[Codex Orchestration](../codex-orchestration.md)、計測の仕様と制約は[Codex Metrics](../codex-metrics.md)、独立Analystの役割は[Analyst](../analyst.md)がOwnerである。

## 1. 背景と判断したい問い

目標は「Root InstructionのBytes」「個々のAgentのToken」「Agentの人数」を最小化することではない。**Architectureの判断品質と独立レビューを維持しながら、同等の作業を完了するまでの総コスト、手戻り、人間の介入を抑えること**である。

これまでの実験・分析で見えた現象を次の3つの問いとして整理する。

1. どのInstruction配置・取得方法が、必要なArchitectureの理解と周辺影響の検出を助けるのか。
2. Coordinator／Developer／Designer／Reviewerの協働は何を発見し、どの工程に追加コストがあるのか。
3. 次のVertical Sliceで何を最低限観測すれば、追加Frameworkなしに改善判断ができるのか。

ここに掲載する異なる時期・タスクのToken数やQuota変化を、同条件の前後比較や因果的な削減率と解釈しない。

## 2. 根拠と各調査の位置づけ

| 観測対象 | 主な結果 | 比較上の境界 |
| --- | --- | --- |
| [#75：Compact Root A〜G](compact-root-ab-c-review-experiment-2026-10-28.md) | 約67KBから約10KBへのRoot短縮で初期Instruction切断を回避したが、安定したQuota節約は確認できなかった | Coordinator委譲と直接Reviewer、Browser・承認・確認Scopeが異なる探索的7試行 |
| [L0/L1：Rich Root・Routing A〜F](rich-root-routing-l0-l1-abcdef-experiment-2026-10-31.md) | 96KiBの全文Delivery、Formal Owner Routing、周辺探索、文書修正の質を比較 | 主に単独Root Session。同条件反復は少なく、事前の完全なGold Setなし |
| [10月27日活動の再集計](agent-instruction-routing-and-multi-agent-cost-synthesis-2026-10-31.md) | Total Input 56,877,877、Noncached Input 1,082,421。Developer／Coordinator／Reviewer／guardianを区分 | 特定時間窓の活動量。Role別Quotaや費用には換算できない |
| [#66：実際のMulti-Agent実装と検証](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/66) | Coordinatorと3 Developer、Designer、Reviewerが協働。実装・UI検証・Architecture Review・追加修正の実績と、復元・検証の反復を観測 | 単独方式との対照なし。実装以外の文書作業・調査・修正・最終検証も観測期間に含む |

#75のA〜GとL0/L1のA〜Fは**別の試行系列**である。これらの単体比較と#66の実開発を、ひとつの同条件実験として扱わない。

### #75：Rootの短縮は直接の節約策とは限らない

- Coordinatorの旧Root Aから短縮Root Bへの5時間Quota観測増分は **+24→+27 pp**。直接Reviewerの旧Root Dから短縮Root Gは **+18→+18 pp**。
- 短縮により初期Deliveryが成立することと、正確な判断・完遂コスト・Quota節約が成立することは別。
- 個別Trialの成功・失敗をそのまま方式の優劣に一般化できない。

### L0/L1：探索の到達範囲と解釈の正しさは異なる

- 従来の32KiB収録上限ではRich Rootの後半が初期注入から欠落していた。96KiB設定ではRoot全文の初期収録を観測したが、それだけで品質・Quotaの改善を実証したわけではない。
- Formal Ownerへの明示RoutingでInputの少ない条件があった一方、README等の周辺文書を取得しない試行があった。
- 周辺探索を広げた条件でも、**歴史的InventoryのStatus／基準時点を取得せず、現行実装との差だけで過去の記録を変更する**誤判断があった。
- 中心CQ／SSR／Execution判断は全条件で概ね良好。Documentation修正の旧採点には、架空README例を実アプリに過剰適合させた評価が含まれるため、品質の厳密な順位には使わない。
- RootのRouting位置やExploration文面について、品質同等のコスト優位を証明できた条件はない。

### #66：実作業から得られた追加の観測

- 2026年10月31日の対象作業区間について、業務SessionはCoordinator 1、Developer 3、Designer 1、Reviewer 1の計6 Session。これに承認審査由来のguardian 15 Sessionが付随し、**集計対象は計21 Session**。guardianを15人の業務Agentとは数えない。
- 当該作業区間における21 Sessionの本人Usage集計（別途記録されたReviewerのコンテキスト圧縮Usage 1件を含む）は、Input **178,350,696**、うちCached Input **174,746,240**、Output **341,643**。Coordinator本人はInput **59,591,948**、トップレベルTool Calls **188**。**663 Tool Callsは業務6 Sessionの本人Call合計**で、guardianのTool Callsは0件。これらは当該区間の観測集計であり、請求原価や純粋な実装コストではない。
- Coordinatorの記録上の**4つのtask区間の実時間合計は64分50秒（約65分）**。これは5分Bucketによる活動時間推定でも、全体の経過時間・純粋な推論時間でもない。中断・再開による作業状態の再確認もあったが、再開コストをToken単位で分離することはできない。
- Designerは実画面の取消・削除後にFocusが適切に復帰しない問題を発見し、UI修正と回帰テストにつながった。ReviewerはAppError系統、Naming、FormattingなどのArchitecture／Coding契約上の問題を指摘した。
- Formattingの修正・検証では、構文・Renderの意味保持を意識した比較も行われた。特にVue Templateの改行はRenderに影響し得るため、Formattingの合格条件は見た目やLintだけではない。
- Early Reviewと最終候補で検証する価値は異なる。独立した欠陥発見には実益がある一方、候補Tree更新の前後に重なる検証・比較器作成・再開時の環境復元には改善余地がある。必要な再検証まで削減対象にしない。

#66の集計値と10月27日の集計値は、作業規模、Role構成、観測窓、含まれる作業が異なる。Inputの倍率から「前回より非効率」「Multi-Agentが単独より高コスト」などを判定しない。

## 3. 横断して支持された解釈

### 3.1 InstructionのDelivery・Discovery・Interpretation・Application・Verificationは別段階

```text
初期Instructionが届く
  → 変更に関係するFormal Ownerを見つける
  → 本文・条件・例外・時点・Scopeを確認する
  → 実際のTask・変更候補へ適用する
  → 成果物と検証結果で遵守を確認する
```

これらを混同しない。Toolの検索HitやRead成功は、本文の必要範囲の取得・理解・適用を証明しない。巨大なTool出力が途中で切れた場合も、取得完了と扱わない。

L0/L1での周辺文書の未取得と歴史的Inventoryの解釈誤りは、取得・解釈・適用を区別する必要性を具体的に示す。#66の[公開Reviewer報告](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/66#pullrequestreview-5722024099)が示すのは、AppError・Naming・Formatting等の問題の発見と修正である。**各指摘と特定の正式規則本文の取得時点との前後関係は、この公開根拠だけでは確定しない。** また「特定のRoot配置が原因」「新しい自動Rule Engineが必要」という因果も示していない。

### 3.2 独立Roleには品質への具体的な寄与がある

Designerの実画面確認とReviewerのArchitecture契約検証は、実際に異なる問題を発見した。**独立Reviewerを削る、Roleの人数を一律に絞る**という案を単純なToken節約策として採用しない。

一方、各Agentが同じ検証を行う必要性は目的・対象SHA・リスクによる。Developerの完了報告だけでReviewerの必要な検証を代替せず、確定前の無目的なFull Suite反復も標準化しない。

### 3.3 作業の再開と候補確定の境界が効率に影響し得る

中断後のCheckout・HEAD・Environment・Evidenceの復元、Early ReviewからFinal Candidateへ至る変更、Tool結果や検証環境の再取得は、実際の作業コストである。

ただし、今回のログから「無駄な再実行の総Token」「Handoff改善で節約できる割合」は算出できない。まず現行のCheckout PreflightとEvidence Handoffを運用し、反復が残る箇所を調べる。

### 3.4 Token・Quotaは品質と合わせて評価する

- InputにはCached Inputが多く含まれる。Cachedは無料を意味せず、Total Inputが個別Contextサイズや請求金額を表すわけでもない。
- 5時間／週間Quotaのused_percentはAccount-wideなSnapshot。Root・Subagent・AnalystへToken比率で配賦しない。
- Session数、明示spawn数、guardian数、子へ継承された履歴は別の概念である。
- 観測上の短時間・低Inputだけで、欠陥検出・修正の正確性・未検証リスクが同等だとは判定しない。

## 4. 現時点の設計判断と保留事項

| 項目 | 方針 | 判断の性質 |
| --- | --- | --- |
| Rich RootとSelective Routing | 共通のArchitecture意味を保持し、Taskに必要な正式Ownerへ進む | 現行運用を維持する判断。最適性の実証ではない |
| Role別の入口 | CoordinatorはTask／依存／委譲、Developerは変更対象とOwner、Reviewerは独立したDiff／リスク、DesignerはUI／実画面を主な入口とする | 固定の閲覧制限を設けず、必要な横断探索・Owner往復を認める |
| Early ReviewとFinal Candidate | 早期の欠陥発見は維持し、最終候補のSHA／Treeと検証Scopeを明確にする | 既存Orchestration規則を適用し、削減率を約束しない |
| Concept Map | 複数Invariantの関係が既存説明で不足する具体例が出た場合のみ検討 | 現時点で追加しない |
| 新規Agent／常時Collector／一律Quota測定 | 導入しない | 実際の不足が見つかるまで既存Mechanismを利用 |
| 更なる大規模A/B試験 | 当面実施しない | 統計的な最適性の証明より実開発の完遂を優先 |

この表は正式契約を新設するものではなく、既存の採用方針を実測と併せて記録したものである。

## 5. 次のVertical Sliceで行う軽量観測

次の **2〜3件程度の実際のVertical Slice** で、実装を目的とする通常のCoordinator運用を続ける。対象PR／Sliceと完了・未検証状況を把握し、詳しい原因分析は問題が生じた箇所を中心に行う。問題が生じた作業だけを取り出して、全Sliceの品質傾向へ一般化しない。追加の大型実験や毎PRのIndependent Analyst起動を前提にしない。

| 観点 | 最小限の観測 | どう使うか |
| --- | --- | --- |
| コスト | 既存Collectorで取得できるInput／Cached／Output、活動Bucket。比較可能な場合のみBefore／AfterとAccount-wide Quota | Task・測定範囲・交絡を明記。前後差を因果的な節約率と扱わない |
| 品質 | Reviewerが新規に発見した契約違反・UI不具合、再レビューと最終SHAでの検証範囲 | 何件Reviewしたかより、発見内容と解消・未確認を確認 |
| 再開 | 中断後の作業再開で再取得したHEAD／Owner／Environment／検証証拠 | 復元に意味のある重複が頻発した場合だけHandoff改善を検討 |
| 手戻り | Formatting・Naming・Contractの後戻り、候補SHA更新による追加Full Validation | 必要な独立検証と、原因が変わらない反復を区別 |
| 人間介入 | 指示の追加、作業停止、再開、重要判断の差し戻し | 介入の理由を定性的に記録。件数だけで品質を評価しない |

**実施方法:** 通常作業では既存のPR・Session・CI／Review記録を利用する。分析の必要性が生じた場合だけ、既存Collectorを使って対象Root集合・期間・Script Revisionを固定した非AI Snapshotを取得する。独立Analystが必要な場合もユーザーの明示起動を前提とし、Target実行と分析推論の測定Windowを分離する。新規Hook、恒常Monitoring、常駐Agent、専用DBは追加しない。

**振り返り条件:** 2〜3件後、同種の再開・手戻り・不要な検証が繰り返されたか、および判明している未解決・未検証リスクを確認する。通常の小さな問題が反復しなければ、原則として現行方針を維持する。一方、**重大な単発問題や権限・安全境界、重要なFormal Ownerの誤適用、明らかな高リスクの未検証事項**は再発を待たず個別評価する。問題が見つからなくても、未検出の不具合が存在しないと実証したことにはならない。改善が必要な場合は、まず責務／Handoff／既存規則の境界を確認して局所的に対処する。

## 6. 判断の限界と今後の位置づけ

- #75、L0/L1、#66は条件が異なる。単純な前後Token比較で方式の勝敗を決めない。
- 同条件の大量反復、事前Gold Set、Agentごとの正確なQuota Ledger、単独方式との厳密な対照はない。
- 修正の品質とRoleの寄与には具体例があるが、総生産性・コスト削減率・一般化可能な因果効果は未確定。
- 計測すること自体も時間・Quotaを使う。分析負荷まで含めて改善価値を判断し、常時測定を既定動作にしない。

**結論:** Instructionの量・探索の速さ・Agent数を単独で最適化するのではなく、**適切な情報を取得して変更へ適用し、独立した品質確認を経て作業を完了する全体の流れ**を改善対象とする。現在のArchitecture運用を実開発で使い、観測できた繰り返しだけを小さく是正する。
