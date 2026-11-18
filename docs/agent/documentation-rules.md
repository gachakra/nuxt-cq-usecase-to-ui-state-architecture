# Documentation Rules — 図表と説明の設計

この文書は、Repository 全体の **Markdown / Architecture Documentation の作成・保守**を扱う正式な Agent 向け規則である。TypeScript / Vue の Comment・JSDoc / TSDoc の書き方は [Coding Rules](coding-rules.md) が所有し、Domain / Application / Execution の正しい契約は [Architecture Rules](architecture-rules.md)、[Architecture Specification](../architecture/README.md) などの各 Formal Owner が所有する。

**適用範囲:** トップ [README](../../README.md)、[Architecture Specification](../architecture/README.md)、Agent 向け文書、Concept Map / Planned、Report、実装説明、その他この Repository 内の人間・Agent が参照する文書。適切な図表化は、特定の Agent の役割や文書の階層に限定しない。

## 1. Documentation as an architecture interface

ドキュメントは単なる文章の保存場所ではなく、概念・責務・状態・依存方向・判断理由・検証範囲を読者に正確に伝える **Architecture の理解インターフェース**である。

文章、コード例、表、Flowchart、Sequence Diagram、State Diagram、Component / Dependency Graph などを、理解しやすい表現として積極的に使い分ける。**図を増やすこと・文字数を減らすこと自体を目的にしない。** 特に、禁止される依存、例外条件、並行実行、SSR / Hydration、Error Traceability などは省略や図示の単純化で意味を失わないようにする。

原則として **図で構造や流れを俯瞰し、文章・コード例・Invariant で正確な意味と理由を説明する**。図だけで正式契約のすべてを表現したつもりにならない。

### README.md の変更は事前承認制

`README.md` は Repository の外向け入口であるため、**Agent は README の内容変更に先立ち、理由・対象箇所・具体的な差分案をユーザーへ示し、明示的な承認を得る**。追記だけでなく、削除、表現の修正、章立て・コード例・図表・リンクの変更も対象とする。README の詳細化を自動的な文書同期作業として扱わず、詳しい契約は適切な Architecture / Planned / Implementation 文書へ置くことを優先して検討する。

- **承認の範囲:** ユーザーが README の具体的な変更内容や対象を直接指定した場合、その指定された範囲は承認済みとし、同じ変更への再確認を要求しない。変更理由と案だけを述べた提案は承認ではない。
- **承認の代用にしないもの:** 一般的な PR Review / Merge 判断、Commit / Push の操作許可、Architecture Specification・他文書の変更依頼、「関連文書を更新する」といった包括的な作業指示を、README 内容変更の承認と推定しない。README 編集が承認済みでも、GitHub への公開・Commit / Push の権限と許可は既存の操作規則に従う。
- **未承認の場合:** README の更新が必要だと判明しても直接編集せず、該当箇所を「要更新」と記録し、具体的な修正案をユーザーへ提示する。他の承認済み文書・コードの作業は止める必要がない。
- **他の文書ルールとの関係:** §4 の図表改善や §3 の意味整合の点検は、README の変更承認を与えるものではない。内容を点検・提案することと変更を加えることを区別する。

## 2. Representation selection

| 説明したいこと | 第一候補 | 注意点 |
|---|---|---|
| 責務分離、処理・文書参照の分岐、依存方向 | Mermaid Flowchart / Graph | 矢印が「呼出」「データ流」「依存」「参照」のどれなのかを明示する |
| Request / Response、UseCase / Execution / UI の相互作用 | Mermaid Sequence Diagram | 実際の呼出順・非同期境界を勝手に同期化しない |
| Lifecycle、状態遷移 | Mermaid State Diagram | Aggregate pending と invocation-specific completion を混同しない |
| 構造・包含・Ownership | Mermaid Flowchart / Component的な構造図 | Kernel / Capability と Clean Architecture Layer を同一視しない |
| 比較、責務マトリクス、実験条件、採否 | Markdown Table | 値と前提を対応させ、条件の違う実験を同列比較しない |
| 構造上の位置・短い階層 | Text Tree / 簡潔なコードブロック | 意味が十分に伝わるなら無理にDiagramへ移さない |
| ブランド図・複雑な自由配置など | SVG、画像、外部生成Diagram | 生成元 / 更新方法とアクセシビリティを考慮する |

**GitHub 上で表示する Markdown 図の第一選択は Mermaid** とする。PlantUML、Graphviz / DOT、D2、draw.io 等も目的に合えば使用できるが、GitHub Markdown がそれらのソースを自動描画するとは仮定しない。通常は SVG / PNG 等への変換とソースの管理方法を明示する。

## 3. Semantic fidelity / source of truth

- **図は正式なOwnerを補助する表現。** Root / Concept Map / README / Report に図を複製しても、Normative Contract の正本と優先関係を変更しない。
- **矢印の意味を明示する。** UseCase→Executionは適応、Execution→UIはState供給、Watcher→UIはimperative reactionなど、単一図に複数の関係が混じるならラベルまたは凡例を付ける。
- **CQの意味を維持する。** QueryExecutionはNuxt AsyncData-backed、CommandExecutionは独自のReactive Stateであり、対称性のために同じ実装に見せない。
- **ConcurrencyとStateを正確に扱う。** Commandのcompletionは各invocationの通知、data / errorはlatest completed snapshot、pendingはaggregate lifecycle。単純なSuccess / Errorへの排他的分岐図だけでこれらを表現しない。clearは取消ではない。
- **Domain所有関係を維持する。** Context / Kernel / Capabilityは最上位の意味的な境界と構成であり、`Capability → Kernel` は許可、`Kernel → Capability` は禁止する。必要な `Kernel → Kernel` の公開 Domain Concept 参照は [Architecture Rules §3](architecture-rules.md#3-context-boundary) の条件で許容する。`Capability → Capability` 等は現時点で Planned Proposal であり、図で確定済みの許可・禁止として扱わない。文書参照経路・ファイル配置・実行フローを、ドメイン依存関係に読み替えない。
- **例外と条件を落とさない。** Error cause chain、HTTP/DTO Boundary、Server-side concurrency、GitHub mutation must-readのような条件付き規則を図の単純化によって消さない。
- **独立した評価と観測限界を明示する。** Plannedの仮説を実測済み、Tool Callを文書の理解済みなどとして図示しない。

図や表の見出し・注記では、**何の関係を表すか、何を省略しているか、どの正式文書が正本か**を必要に応じて説明する。図に記載した内容と本文の整合が確認できない場合、情報の削除より先に修正と明確化を検討する。

## 4. Incremental visualization across the repository

**関連変更・レビュー・Architecture検討の際に、既存の図表化できる説明を発見したら、その都度改善を検討し、意味を保てる場合は図表に置き換える・追加する。** これはトップREADME、Architecture Specification、横断的なConcept Map / Planned、Agent運用文書、Report、実装説明に共通して適用する。

- 全文書の一斉変換や巨大な図表置換PRを必須としない。実際に触れた文書を起点に、小さく検証可能な単位で改善する。
- 簡単な箇条書き・コード・不変条件を無理に図へ置き換えない。元の文章が重要な理由・制約を持つ場合は、図と併存させる。
- ASCIIで表現していた意味をMermaid化する場合は、見た目の置換にとどめず、矢印方向・所有関係・凡例を検証する。ただし図示の機会を理由にArchitecture Contract自体を独断で変更しない。
- 同じ構造を複数箇所に載せる場合、正本の変更時に関連する図やリンクを同期する。複製の保守コストが高いなら正本への参照へ置き換える。
- 正式Ownerに変更があるPRでは、関連するRoot / Concept Map / Diagram / READMEを軽量に点検し、影響箇所を **「要更新」「確認済み・変更不要」「未確認」** のいずれかで明示する。Rule IDやリンクの存在だけで意味の同期を証明しない。全変更で新しい管理システムや自動同期を前提にしない。
- 横断的なConcept Mapは **Rich Root + Selective Routing + Optional Concept Maps** 方針の任意の理解補助。全Taskに必要な固定中間階層や、別の正式Ownerにしない。

## 5. Review / validation

図表を新規追加・変更するときは、影響に応じて次を確認する。

1. **Semantic review:** 図のノード・矢印・状態・条件・例外が対応する正式Ownerと整合する。元の文章にあったInvariantを欠落させていない。
2. **Rendering review:** Mermaid構文、GitHub Markdownでの表示、長いラベル・モバイル幅・ダークモードでの読みにくさを可能な範囲で確認する。実際に描画していないなら描画検証済みとは報告しない。
3. **Text alternative:** 図だけに依存せず、周囲の文章・表・リンクから重要な結論を理解できる。SVG等では代替テキストを付ける。
4. **Maintenance:** 変更先の正式Owner、Markdownリンク、図と本文の重複箇所が追跡できる。
5. **Scope / evidence:** Plannedの設計提案、観測済みReport、適用済み正式Contractを混同せず、変更・検証の事実だけを報告する。

この文書は Documentation 表現のルールであり、既存Architectureの置換、新しいAgentの起動、設定の有効化、GitHubの操作権限の変更を許可するものではない。
