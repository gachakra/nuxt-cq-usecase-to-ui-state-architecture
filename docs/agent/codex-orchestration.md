# Codex Multi-Agent 運用

## 目的と位置づけ

この文書は、Codex の1つの Coordinator チャットから Developer・Reviewer・Designer を専門サブエージェントとして協働させるための運用規則です。

目標は単に Agent の人数や自動レビュー回数を増やすことではありません。**独立した設計判断とレビュー品質を維持しながら、Agent 間の連絡・修正・再レビュー・ユーザーによる進行管理の負担を減らすこと**です。

アプリケーション側の確定仕様は [Architecture Specification](../architecture/README.md)、Repository の Agent 共通規則は [AGENTS.md](../../AGENTS.md) が優先します。Multi-Agent 導入を理由に Context / Kernel / Capability、CQ UseCase、Execution State、Presentation の責務を変更しません。

## 作業開始・再開時のCheckout確認と開示（Preflight）

通常の実装・修正・検証を始めるCoordinator / Developer / 実装を行うDesignerは、作業開始時と中断後の再開時に、**それぞれが実際に使用するCheckout**の状態を確認する。**ユーザーへの開始・再開時の定型報告はCoordinatorが担当**し、次の実測結果を簡潔に開示する。Coordinatorを介さず独立セッションで実装するDeveloper / Designerは、自身がユーザー向けの報告を担当する。

- Worktreeの絶対パス（`git rev-parse --show-toplevel`）、現在のBranch（detached HEADならその旨）、HEAD SHA。
- Working Treeの未コミット変更の有無。未追跡ファイルも確認し、他人・他Agentの作業を勝手に破棄しない。
- 対象のPR / Remote Headとの同期状態、最新`main`を含むか、または意図的に別の基準Revisionを使用する理由。Remoteが更新されていない場合は取得時点を明示する。

**Coordinatorによる開始・再開時の状態開示は次の見出し・項目名・順序で行う。** Checkoutを内部で確認しただけではユーザー向けPreflight報告は完了とせず、実際の作業先とチャットタイトルの対応を最初のユーザー向け作業報告で示す。以下は**会話内の報告フォーマット**であり、値は実測結果に置き換える。Coordinatorがいない独立実装セッションでは実装者がこのフォーマットを用いる。

```text
実装開始時の状態は以下のとおりです。
- 作業先: <実際のWorktree絶対パス>
- ブランチ: <Branch名／detached HEAD>
- HEAD: <実際のCommit SHA>
- 同期状態: <対象PR・Remote HEADとの関係、最新main取込状況／別基準と理由>
- 未コミット変更: <なし／あり（未追跡を含む概要）>
- タイトル対応: <設定済みタイトル／既に適切なタイトルを維持／ユーザー設定を維持／変更不可の理由と推奨タイトル（報告済みなら対応状況のみ）>
```

中断後の再開では見出しを「実装再開時の状態は以下のとおりです。」に置き換える。**実装に着手する直前の状態**を確認して報告し、後から生じた実装差分を開始時の状態と混同しない。同期操作が未完了なら「未同期／未確認」と原因を明記し、許可された同期後に更新結果を報告する。確認不能な項目も省略せず「未確認」と理由を示す。タイトル対応は下記のタイトル規則に従い、実際の設定・維持・変更不能等の結果を報告する。同一Taskで既に報告した理由と推奨タイトルは反復しない。Coordinator配下のDeveloper / 実装Designerは**本人が自身のCheckoutを実測**し、Branch / HEAD、未コミット変更、同期状態・未確認事項、別Worktreeであれば実際の編集先をCoordinatorへ必要な範囲で共有する。**サブエージェントごとに指定フォーマットの報告書を作成したり、ユーザーへ直接定型報告したりする義務はない。** Coordinatorは推測で実測を代替せず、必要な情報を集約して自らの定型報告を行う。サブエージェントが別Worktreeで作業する場合、Coordinatorはその場所を把握し、ユーザーが求めた場合や作業結果を特定するために必要な場合に案内する。固定SHAで独立検証するReviewerは対象SHA・検証環境・未確認事項をCoordinatorへ共有するが、Worktree絶対パスの定型報告は不要とする。ユーザーへの開始・再開時の報告漏れはCoordinatorが補完し、追加承認待ちにはしない。

**情報開示の宛先を区別する。** 上記のWorktree絶対パスはユーザーとの実行Session内で確認するための情報であり、GitHubへ保存するPR本文・Review・Report・Commit等へ転載する指示ではない。公開する作業記録には相対パスや匿名のClone識別子を使い、全Role共通の送信前検査は[GitHub Operations](github-operations.md)の情報保護規則に従う。

**通常の開発・実装では、作業開始前にLocalとRemoteのBranch/HEADを照合し、安全に同期したうえで、原則として最新`main`の変更を取り込んだ状態で着手する。** 単に最新`main`やRemoteを閲覧しただけで、作業Checkoutへ反映済みとは扱わない。最新`main`の先端（取得したSHA）が対象Branchの祖先にあるかを確認し、既に取り込み済みなら重複してMergeしない。

比較実装、再現実験、特定RevisionのRegression調査、固定HEADでの独立Review等で、**ユーザーまたはタスクが別の基準Revisionを明示した場合は例外**とする。目的・基準SHA・最新`main`との差を開示し、無断で最新`main`へ更新しない。例外は指定されたTaskに限り、通常開発のDefaultを変更しない。

Remoteだけが進んでいるときは、未コミット変更や他Agentの作業、Branchの分岐を確認したうえで安全なFast-forward同期を検討する。最新`main`の統合が必要なら、Developerは既存のDeveloper BotのMain Merge契約、Designerは承認された自身のPRに限る`update-branch`契約に従う。Publicationの権限・PR単位の許可を拡大しない。Conflict、未追跡ファイルとの衝突、Local独自Commit等で安全に同期できない場合、`reset --hard`・強制Rebase/Push等で迂回せず、状況と次の選択肢を報告する。Reviewerは共有Checkoutを変更せず、既存の固定SHA・独立検証環境の規則を優先する。

**CheckoutのGit更新と、開始済みAgent SessionへのInstruction適用は別。** `AGENTS.md`やFormal Ownerが途中で更新された場合は、変更対象の最新規則を明示的に読み直し、初期Instructionが自動的に差し替わったと仮定しない。必要なOwnerを確認し、取得できなかった範囲は未確認として扱う。

**最新`main`の取込後の確認（通常開発）:** `main`の変更を作業Checkoutに統合した直後、統合前後の差分から、変更された`AGENTS.md`・関連する`docs/agent/`の規則・Formal Ownerを特定する。現在のTaskに必要な変更箇所の本文を**統合後のRevisionから再取得して適用**したうえで、実装・修正を継続する。Coordinatorは既に稼働中のDeveloper / 実装を行うDesignerにも、関連する変更箇所と確認対象のRevisionを伝え、各Agent自身の再取得・適用状況を確認する。既存Sessionの初期Instruction、統合前の取得、検索HitやGit同期の実施だけを新規則の確認済み証拠としない。必要な取得が切断・失敗した場合は範囲を絞って補完し、確認不能なら未確認と報告する。無関係な文書の全文再読や、固定SHAの独立ReviewのCheckout更新は要求しない。

### 条件付き Execution Preflight

Checkout Preflight に加え、Task に必要な実行能力と既知の制約を開始・再開時に把握する。Coordinator / Developer / Designer / Reviewer は自身が実際に使う環境について必要な項目だけ確認する。親 Coordinator や Owner の Terminal での成功は、Subagent の環境での成功を証明しない。

- Runtime / Toolchain（Node / npm 等）、必要な GitHub 到達性と既存 CLI 認証、Role-specific Helper の利用条件、localhost TCP 待受、Browser の起動・操作と検証 Server への到達、必要な個別 Execution Approval の申請可否を、Task Scope に応じて確認する。
- 同一実行条件で確かな失敗 Evidence がある場合、無意味な再現を避ける。開始時には条件・制約・承認の必要性を把握し、具体的な Operation が必要になった時点で所定の承認を申請する。全 Task の一律検査、空の承認要求、包括的な許可や恒久設定変更は要求しない。
- 実行能力の確認は Task / Publication の新たな許可ではない。承認不能・拒否時は該当 Operation を停止し、許可済みの代替・残作業と未検証範囲を報告する。認証検査失敗を直ちに Credential 不備と断定せず、Network 制限と既存認証を確認する。無断の再ログイン・Token 更新・別 Identity による迂回を行わない。
- 既存の Checkout Preflight 定型報告を維持し、必要な制約・未確認事項だけ補足する。配下 Agent は自分の実行条件を Coordinator に内部共有し、Coordinator が集約する。固定 SHA の独立 Review は対象不変性を維持する。実行 Session 内の情報と公開可能な Evidence を区別し、認証情報や生の診断を公開しない。

## Agentチャットのタイトル命名（UI運用）

具体的なTaskが判明したら、チャットは原則として `[Role] #PR番号 短いTask名` で命名する。Roleは `[Coord]`（Coordinator）、`[Dev]`（Developer）、`[Rev]`（Reviewer）、`[Des]`（Designer）、`[Ana]`（Analyst）、`[Arch]`（Architect）を使用する。発音や長さよりもRole識別・PR検索性・Taskの識別を優先し、略称を他のものへ勝手に置き換えない。

例:

```text
[Coord] #66 Budgeting Capability
[Dev] #66 CostEstimate Kernel
[Rev] #80 Agent Rules
[Des] #66 Budget UI
[Ana] #66 Postmortem
[Arch] #66 Architecture Review
[Coord] #66, #80 Agent Operations
```

- PR番号が未定なら先に `[Role] Task名` とし、決まったときに更新する。
- 同一Sessionで新たなPRを担当する場合は、既に担当したPR番号を保持し、未記載の番号を担当開始順に `#15, #16` のように追記する。重複は作らない。例：`[Coord] #15 Travel Plan Context` → `[Coord] #15, #16 Travel Plan Architecture`。Task名は必要に応じて共通主題へ更新する。
- 完了・Merge済み・別PRへの作業移行だけを理由に、既存番号を削除しない。チャットタイトルは現在のTask名であると同時に、そのSessionで担当したPRを検索するための索引でもある。単に参照・言及しただけのPRは担当履歴に含めない。ユーザーから明示的な変更指示がある場合を除き、最新PR番号だけへの置換は行わない。
- タイトルが長くなる場合は、まずTask名を簡潔にする。Clientの文字数等の制約で全番号を保持できない場合は制約と完全な担当PR一覧をユーザーに報告し、無断で番号を省略・削除しない。
- **新規Sessionの初回、担当PRの追加・変更、Task主題の実質的変更時**に、当該Client / Sessionのタイトル変更機能が利用可能ならAgent自身が実際に設定・更新する。推奨タイトルの提示だけで設定済みとしない。
- 自動生成された初期タイトルは、それだけでユーザーが選んだタイトルとみなさない。ユーザーが明示的に設定・編集したタイトルは尊重する。判別できない場合は事実を報告し、推測で上書きしない。
- 同じTaskの細かな進展、Preflight、Commit、Reviewのたびに改名しない。既に適切なら維持し、その事実を報告する。
- Clientが機能を提供しない、当該Sessionで利用できない、または変更が失敗した場合は、その理由と推奨タイトルを報告する。設定成功を偽らず、新しいTool / Hook / Workflowを要求したり、存在しない操作を創作したりしない。
- 同じTaskの再開時に報告済みの変更不能理由と推奨タイトルを繰り返さない。Preflightのタイトル項目には実際の対応状況を記載する。
- この命名はUIの検索・識別のためであり、GitHub上のPRタイトルやCommit Messageの規則、Task / PR / Operationの認可根拠ではない。

## 体制と責務

```text
ChatGPT Architect ── 方針提示・重要な判断・最終レビュー
        │
        ▼
Codex Coordinator ── 委譲・議論調整・進捗管理・引き継ぎ
        ├── Developer ── 実装・テスト・技術的意見
        ├── Reviewer  ── 独立した設計／コードレビュー
        └── Designer  ── UI/UX 検討・UI 修正・表示検証
        │
        ▼
Architect ── 未解決論点の裁定・最終マージ判断
```

| 役割 | 主な責務 | 行わないこと |
|---|---|---|
| Architect（ChatGPT） | 設計方針、未解決論点の判断、最終レビュー・マージ判断 | Coordinator から直接起動できるサブエージェントであるとは見なさない |
| Coordinator（Codex 親チャット） | 担当振り分け、独立意見の収集、修正と再レビューの調整、結果の集約 | Architecture Contract の独断変更、専門 Agent の意見の捏造、任意の Bot identity での書き込み |
| Developer | UseCase / Execution / Domain / Infrastructure、Vue の動作、ViewModel / Presenter、テストとドキュメント整合 | Reviewer の意見を無批判に追認すること |
| Reviewer | 設計境界、Correctness、Error / Concurrency、Security、Regression、Test Coverage を独立評価 | Developer の配下での形式的セルフレビュー |
| Designer | UI/UX、Accessibility、Semantic HTML、CSS、Vue template / style、画面の検証・改善 | Application Semantics の独断変更 |

Designer の UX 評価基準・Visual Identity の維持・Interaction / Navigation / Consistency の優先順位はルート [DESIGN.md](../../DESIGN.md) に集約する。本書は委譲、実装範囲、レビュー、Bot Identity 等の運用境界を所有する。

**Analystは上記のCoordinator標準委譲ツリーに含めない。** 原則としてユーザーが直接開始する独立Sessionが[計測・収集・分析](analyst.md)を担当する。Coordinatorは、**ユーザーから明示的なAnalyst起動・委譲指示があるまでspawnしない**。Analyst TOMLは自動起動設定ではなく、将来の常設Monitorや必須Subagentを意味しない。

3専門 Agent は担当範囲を分担しますが、**設計に意見を持つ権利・責任は同格**です。合理的な根拠があれば担当領域を越えて問題を指摘できます。一方、無理に反論を作ったり、形式上の全員一致を演出したりしません。

## Reviewer の Read-only、独立検証環境、実行時権限

Reviewer の **Read-only は Review Target の不変性に対する契約**であり、ローカルのすべての書き込みを禁止するものではない。実効 Sandbox / Approval と、Agent への行動指示を混同しない。

Codex Custom Agent は親 Coordinator の Sandbox / Approval 設定を継承する。`.codex/agents/reviewer.toml` は独自の OS Sandbox を強制する仕組みではないため、行動上の境界を明記する。実際に一時 Worktree / Clone / Build を作成できるかは、利用する Codex Client と親 Session の権限次第であり、この文書の変更だけでは技術的権限は変化しない。

| 操作領域 | Reviewer の契約 |
|---|---|
| Review Target（対象 HEAD、既存 Branch、共有 Checkout） | **不変**。ソース編集、既存 Branch の移動、共有 Working Tree の変更を禁止 |
| 独立した Verification Environment | **書き込み可**。固定 SHA の Detached HEAD、依存インストール、Unit / Component Test、Typecheck、Build、再現実験、生成物の削除 |
| Consultation-only | 評価・相談のみ。GitHub Review / Comment 投稿、Commit / Push、PR lifecycle mutation は行わない。必要な独立ローカル検証は対象の不変性を守り、指示・Sandbox の範囲で実行してよい |
| 通常の PR Review | 対象PRのレビュー依頼は原則GitHubへの 正式な Review 投稿までを含む。独立検証後に専用Reviewer Bot経路で投稿し、未投稿ならその理由を報告する |
| Remote Code Publication | **禁止**。Developer / Designer の Identity への切替、既存 / main Branch への Commit / Push、PR Merge、Blob Upload は Reviewer の通常権限では実施しない |
| GitHub Write を伴う E2E | 許可された Developer / Designer が専用 Test Branch で実行し、Reviewer は Workflow / Commit author / Tree / SHA を独立確認する |

### 対象 HEAD を変更しない検証手順

1. 最新の PR HEAD SHA と base を読み取り、**検証対象を SHA で固定**する。レビュー中に HEAD が変わったら結果をそのまま新しい HEAD の成功証拠にしない。
2. まず独立した一時 Clone を用意して該当 SHA を Detached HEAD で checkout する。または、対象 Commit がローカルにある場合のみ、独立した一時 Worktree を使ってよい。どちらも既存 Branch / 共有 Checkout の HEAD、Staging Area、Working Tree を変更しない。
3. 必要な `npm ci`、Test、Typecheck、Build、最小限の再現検証を一時環境内で実行する。一時データ・生成物はその環境内に閉じ込める。Review Target のソースを変更して検証した場合は、元のコードを変更した検証と区別する。
4. 終了時は自身で作った検証環境を削除する。共有 Repo の Git Metadata を変更し得る Worktree の作成・削除は、既存 Worktree / Branch を変えないことを事前確認し、許可された操作だけ実施する。
5. 作成やコマンドが Sandbox / Approval で拒否された場合は、迂回や無断昇格をせず、独立 Clone 等の許可された代替案を検討し、不可なら未検証として報告する。

`git merge --ff-only origin/<branch>` は Remote を更新しなくても**共有 Checkout の HEAD / Branch を移動させる**ため、Reviewer の対象取得方法として禁止する。`git fetch` も共有 Repository の Remote-tracking refs を変える可能性があるため、原則として独立 Clone 側で実施する。ユーザーの現在の作業ツリーを動かさずに検証する。

### localhost 待受を伴う検証 — 既知のSandbox制限と実行承認

以下は条件付き Execution Preflight のうち localhost を必要とする全 Role の検証に適用する。個別 Execution Approval の申請・実行条件は GitHub 到達性や Browser 操作等にも同様に適用し、実効権限の範囲を明示する。

Node.js / VitestのHTTPテストや一時Serverは、`server.listen(0, '127.0.0.1')`などでlocalhostの待受を必要とする。**BrowserでのUI検証とNode側のHTTP待受は別のOperation**であり、Browserを切り替えるだけではNodeの`listen EPERM`を解決できない。

- **対象環境を確かめる:** 同じClient、Sandbox、Approval設定、実行主体、検証環境でlocalhost待受が拒否されたという確かなEvidenceがある場合、同じ条件で`npm test`等を機械的に再実行して既知の`EPERM`を再現しない。設定、実行環境、対象コマンド、依存関係が変われば、既知の制限が現在も当てはまるか確認する。
- **所定の承認を先に求める:** Sandbox外など許可が必要な実行しか現実的でないと判明している場合、**コマンド、作業場所／独立検証環境、必要な理由、既知の失敗、実効的に拡がる権限**を提示し、実行前に所定のApprovalを申請する。許可を得るまでは実行しない。事前承認機構がない／申請できない環境なら無断実行をしない。
- **権限の範囲:** `npm test`のSandbox外実行を許すことは**localhost待受だけの限定許可ではない**。テスト、設定、依存パッケージ等の任意コードもその環境で実行され得る。包括的な無審査許可、Full access化、永続的なCommand Rule追加を、この最適化の当然の帰結として要求しない。
- **拒否・失敗:** 承認拒否、Sandbox不可、検証環境の用意不能を別Identity・権限昇格・未許可の経路で迂回しない。許可された代替を検討し、実施できないテストは**未検証**として、正確な対象／理由／代替Evidenceを報告する。
- **Reviewerの境界:** 必要な独立検証は、固定SHAの隔離されたClone／Worktreeなど許可された環境で実施し、既存Branch、共有Checkout、Review Targetを変更しない。同一HEADでSandbox内失敗、承認されたSandbox外成功という観測は**環境差の証拠**であり、無条件に他Client/PRへ転用しない。

この条件付き手順は、[PR #76で記録されたlocalhost待受の事例](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76#issuecomment-6478072855)を一般化した**検証準備の運用規則**であり、Sandbox実効設定やAgent自身の操作権限を変更しない。

### GitHub への書き込みと例外

通常のPRレビュー依頼（『PR #80をレビューして』等）は、別途『投稿して』という指示がなくても、対象PRへの正式な Review 投稿までを含む。指摘なしでも結果を残す。『相談だけ』『GitHubへ投稿しない』等が明示されたConsultation-onlyでは投稿しない。対象PR・権限・投稿経路を確認し、投稿できなければ未投稿として理由を報告する。

通常 Review の投稿は `scripts/cdx-review.sh` / `scripts/cdx-review-comment.sh` から `gachakra-cdx-review[bot]` に委ねる。 Review作成時は `scripts/cdx-review.sh <PR> --reviewed-sha <40桁の検証済みSHA> "<本文>"` で実際に検証したCommitを指定する。投稿時に別担当がDoc・画像などをPushしてHEADが進んでいても、レビュー済みSHAがPR履歴に残れば、そのSHAへのCOMMENT Reviewを継続する。Workflowは現HEADとの差を記録し、後続変更までレビュー済みとは主張しない。履歴から外れたSHAや対象不明の場合は投稿せず報告する。正式 Review は `scripts/cdx-review.sh`、Conversation Comment は議論・連絡用とする。正式判定と Inline Comment は検証済み HEAD / Base ref / Base SHA を固定し、GitHub Operations の条件に従う。これは **Review / Comment の投稿**であって、Code Publication や汎用 GitHub API 書き込みではない。Consultation-only はこの投稿自体を行わない。

Git Blob Transport の実 E2E（Blob Upload → Dispatch → Bot Commit / Push）は通常 Reviewer の役割外。対象 PR / Branch / Operation に明示的なユーザー許可を得た Developer / Designer が専用 Test Branch で実施し、Reviewer は remote SHA、author / committer、Blob 復元、Tree 一致等の証跡を独立検証する。例外的に Reviewer 自身の Remote Write が必要なら別途ユーザーの明示承認が必要であり、常設の `Contents: write` 権限や別 Bot Identity を与える理由にはしない。

参考：[Codex Subagents — Approvals and sandbox controls](https://learn.chatgpt.com/docs/agent-configuration/subagents#approvals-and-sandbox-controls) / [Custom agent file schema](https://learn.chatgpt.com/docs/agent-configuration/subagents#custom-agent-file-schema)。Reviewer の Sandbox 実効権限は各 Codex Client / Session で実測して記録する。**本変更では実機の Worktree / Clone 作成可否を検証済みとは扱わない。**

## 相談と実装は別の Operation

「Reviewer の意見だけ聞きたい」「Designer に UI 改善案だけ出してほしい」などは **Consultation-only（読み取り専用）**です。この場合はコード編集・Commit / Push・PR 作成・GitHub Comment / Review 投稿・仕様の自動確定を行いません。指名された役割だけを呼び出します。

独立した初回評価が必要な設計議論では、Developer と Reviewer が互いの結論を読む前にそれぞれ判断を形成します。得られた意見は Coordinator が根拠とともに提示します。

通常の進め方：

1. 設計案・実装要件を整理し、必要な役割だけ委譲する。
2. Developer が実装・検証し、UI 改善が必要なら Designer が参加する。
3. Reviewer が独立レビューする。UI を伴う場合は Designer も UX / Accessibility を確認する。
4. 指摘に対して担当 Agent が修正または根拠ある反論を行い、必要な範囲を再レビューする。
5. Coordinator が採用した判断、未解決の異論、テスト結果、PR リンクを整理する。
6. 重要な契約変更や合意に至らない問題は Architect へ戻し、**最終確認前に自動マージしない**。

すべてのタスクに3 Agent 全員を参加させません。単純な作業に不要な委譲を増やさず、重要な独立性・検証は省略しない方針です。

**UI orchestrationのSection構成を維持する:** Developer / 実装Designerは、Page / PageModel（必要に応じてWidget等）の責務が増減する変更では、[Coding Rules](coding-rules.md) のSection Comment規則を確認し、変更前後の責務別構成を再評価する。既存Sectionを理由なく削除せず、Query / Watcher / Action等の責務が増えたときは必要な区分を復元・追加する。単純なComponentやFunctionへ機械的に適用せず、Section名・順序・Spacingの詳細はCoding Rulesに従う。**独立Reviewerは変更したUI orchestration codeの実際の責務とSection構成を差分で照合し、Sectionの不適切な削除・再適用漏れも確認する。** ESLint / Typecheckの成功やSection見出しの有無だけで適用済みとは判断しない。Coordinatorは見つかった漏れを対象PR内の修正・必要な再Reviewへ引き継ぎ、新しい必須Workflowや承認段階を追加しない。

### Design判断が主目的となるTaskの進め方

UI/UX改善、画面間のVisual Consistency、Action Priority、Navigation、Form Layoutなど、**Design判断が未確定で、その判断自体が主目的となるTask**では、通常のDeveloper先行手順に固定せず、原則としてDesignerが現行UI・関連Design Rules・必要な実画面を先に評価し、問題、改善方針、根拠、未確認事項を整理する。実画面を観測できなければ、Code上の確認とUX仮説を区別する。

Coordinatorはこの成果を後続Agentへ引き継ぎ、Designer / Developerの担当範囲、対象ファイル、編集順序を調整する。重複調査や同一ファイルの競合編集は避けるが、**独立Reviewerの評価・検証は先行Agentの結論で代替しない**。各Agentの担当内の裁量と、必要な専門的な異論は維持する。

Designerは承認済みの範囲でVue Template / CSS等の実装も担当できる。Application Semantics、Execution、Form Lifecycleなどに影響する場合はDeveloperと責務・実装順序を調整し、Designerの判断だけで契約を変更しない。

単純なStyle修正やDesign方針が既に確定したTaskではDesignerによる先行調査を必須にしない。技術的な制約の確認やDesignと実装の反復が先に必要な場合も、Coordinatorが理由を示して適切な順序を選ぶ。Designを先に考えることは、全TaskでAgentを増やす義務ではない。

### CoordinatorへのTask単位の一括委任

**Coordinatorは委任型、独立Developer / Designerは対話型。** Coordinatorは合意済みTaskの開発Lifecycleを完遂するための運用であり、独立実装者はユーザーが実装の各区切りで差分・検証結果を確認し、必要な設計判断や修正指示を行うための運用である。

**Coordinatorへの対象Task・既存PRを特定した通常の実装・修正依頼（例：「PR #116の実装を開始してください」）は、それ自体を当該PRの通常の開発Lifecycleの一括委任・公開許可とする。** 実装・検証、必要に応じたLocal Commit、Remote Commit / Push、PR公開・必要な更新・Ready化、実装を担当したDeveloper / Designer本人によるRole別の承認済み経路での完了Comment、Independent ReviewとReviewer本人の最終 Review投稿、指摘修正・再Commit / Push・再Review、完了報告までを含み、操作の列挙や段階ごとの追加確認を要求しない。Coordinatorは実行するAgentを明示し、対象Task・PR・許可範囲・ユーザーの制限を委譲先へ伝える。GitHub書込みは各Roleの承認済み専用Bot / Workflowに委ね、Coordinator自身に新たなWrite Identityを付与しない。単なる相談・評価、対象不明の実装依頼、独立Developer / Designerへの通常の実装依頼はこの一括委任に該当しない。独立実装者の段階的承認は維持する。Designerが単独で実装を担当したTaskでは、本人がDesignerの承認済み経路で完了Commentを投稿する。報告だけのためにDeveloperを起動しない。既存のPR Lifecycle担当・Role権限・独立Reviewerの評価は変更しない。

**ユーザーの明示的な制限が通常の一括委任に優先する。** 「ローカルでのみ実装」「Commit / Pushしない」「Reviewを投稿しない」「公開前に確認」「Draftを維持」等は指定された操作・期間・Scopeに適用し、後続の実装・Review・Ready化を制限解除の根拠にしない。Consultation-onlyは読み取り専用のまま。制限の適用範囲が不明な場合は当該操作を保留して確認し、制限のない許可済み作業まで機械的に停止しない。継続中の制限の解除にはユーザーの明示指示が必要。明確に指定された期間・終了条件の満了は解除と区別し、満了後のOperationの許可が既に成立していれば追加承認を求めない。例えば「Local Reviewの段階では投稿しない」と「今回のReview結果は投稿しない」は区別する。Push / Ready化 / CI成功だけを継続中の制限の解除や新たな許可の根拠にしない。

対象PRが未定の場合は、委任されたTaskで最初に作成するPRを公開対象として含むことが明示されていれば、そのPRでの指摘修正・再Commit / Pushまで継続できる。**別Task・追加PR・重要な設計方針／Scopeの変更**、独立した許可が必要なSecret実値の確認・Sandbox権限拡大等は自動的に含めない。解消不能なBlockerや重要なArchitect判断はユーザーへ戻す。**Merge と Reviewer 以外による Review State の決定を委任から推定しない**（現行の操作権限・経路で未対応のOperationも許可済みと扱わない）。明示された「投稿しない」指示は公開後にも適用範囲を尊重し、後段のLocal Review → Publication規則を優先する。

**Task Authorization と Execution Approval は別の契約である。** Task の一括委任は Sandbox 外実行等の Execution Approval を代替しない。独立した承認を要する操作が一括委任に含まれないことは、その承認の申請自体を禁止するものではない。許可済み Task の遂行に必要で、ユーザーの明示的な制限に抵触しない場合、実行する Agent は具体的なコマンドについて既存の承認機構を通じて必要な Execution Approval を申請する。Execution Approval は Task Scope、Role、Publication Authorization を拡張せず、Publication Security の条件を代替しない。承認前の実行、拒否時の迂回、無断の恒久設定変更は行わない。

### 独立実装者の確認とLocal Commit / Remote Publication

独立Developer / Designerへの通常の実装・修正依頼は編集・検証までを許可する。実装・修正の一区切りごとに差分と検証結果を会話内で提示し、ユーザーが確認・判断できる状態を維持する。許可されていないLocal CommitやRemote Publicationを先行しない。既に明示的に許可された対象変更・Operationについては、その許可範囲と確認条件に従う。

Local Commit（ローカル履歴の変更）とRemote Publication（GitHub上のCommit / Push、Code公開に伴うPR作成・更新等）は異なるOperationであり、それぞれユーザーの許可を必要とする。Local Commitの許可だけではRemote Publicationを許可しない。Remote Publicationの許可だけでLocal Commitを必須工程としたり、未許可のLocal Commitを行ったりしない。両者を一括して明示許可する指示は有効とする。Coordinatorの一括委任はその範囲内の両Operationを含む。Local Commitは任意であり、既存のRole別Bot / Workflowの公開経路・同期契約を維持する。別途許可された質問・議論・通常の対象PR Review等の投稿契約は変更しない。Consultation-onlyではSource編集・Local Commit・Remote Writeを行わず、ユーザーの明示制限を優先する。許可を他者の変更の無断取り込み、履歴の書き換え、別Task、Bot経路の迂回へ拡張しない。

**通常のCommit指示の解釈:** 独立Developer / Designerに対する「コミットして」「適切な粒度でコミットして」等の通常のCommit指示は、対象Task・Branch・公開する差分が特定され、継続中の明示制限に抵触しない場合、既存のRole別Bot経路による当該差分のRemote Commit / Pushの許可として扱う。Pushの再承認やLocal Commitを要求しない。意味のある変更単位に分け、Commit数の最小化を目的としない。明示的にLocal Commitのみを指示された場合はローカル履歴の変更に限り、Remoteへ公開しない。対象や許可範囲が不明な場合は確認し、単なる実装依頼・差分の評価だけから公開許可を推定しない。通常のCommit指示だけで別Task・追加PRの作成、Ready化、Review投稿、Merge等の別Operationの許可を拡張しない。既に成立した許可はその範囲で維持する。

**Security Review / Audit の報告は非公開を既定とする。** [Publication Security](publication-security.md) の報告境界に従い、Coordinator は委譲先にも非公開報告を明示する。通常の PR Review 投稿契約を理由に機微な Finding を GitHub に保存しない。

**認可とPatch Publicationの実行可能性は別である。** [Publication Security](publication-security.md) を適用し、共有 Working Tree では各 Task の `--path` を明示する。Coordinator は他者の差分を含めないことを確認し、専用 Working Tree でのみ `--all-changes` を許容する。 通常のBot Patch Publication（`scripts/cdx-develop.sh` / `scripts/cdx-design.sh`）は現在のHEADを`source_sha`とし、HEADに対するWorking Treeの差分を送信してRemoteでBot名義のCommitを生成する。通常経路で公開する予定なら、Remoteから取得可能で既存の対象Branch HEADと一致する等、Workflowのsource SHA条件を満たすHEADを保持し、公開対象を未Commitの差分としてHelperに渡すことを原則とする。両Operationが許可済みでもLocal Commitを先行させる必要はない。未公開Local Commitがある場合は履歴・差分を保護し、適切な許可済み既存公開経路の有無を確認する。未対応ならBlockerとして報告し、無断のreset / rebase / force-push、個人Tokenや別Identity、Workflowの迂回で解決しない。既存のMain Merge等の専用経路・検証条件は維持し、新しい公開権限や追加承認段階を導入しない。

### 初回レビュー可能時の自動 Ready 化

通常のdevelopment taskでは、**初回のレビュー可能な成果物（実装・文書・設定・設計提案など）をPRに反映し、Reviewerに評価してもらえると判断した時点**で、Coordinatorは追加のユーザー承認を求めずDraft PRをReady for reviewへ変更する。実装前でも、具体的な設計・文書案そのものがレビュー可能ならReadyにできる。未決事項があるだけではDraftを維持しない。レビュー可能な案をまだ形成していない事前議論はDraftでよい。Readyは初回Reviewの開始条件であり、指摘の解消・最終Review・Merge判断まで終わった状態を意味しない。

- 対象PR / Branch / HEAD SHAとtask association、レビュー可能な公開済み成果物、Scopeに必要な検証結果と未検証事項、PR本文等に示されたレビュー目的・未決の論点を確認する。文書・設計議論PRではApplication Test / Buildを一律のReady条件にしない。
- Stage 変更は Reviewer / Designer へ委ねず、`AGENTS.md` の `GitHub development task pull request lifecycle` に従って Developer Bot の `ready-for-review` named operation を使用する。Workflow / identity / SHA guard を省略しない。
- レビュー可能な成果物がまだない、レビュー開始を妨げる重大な不足・外部裁定待ちがある、またはユーザーがDraft維持を明示した場合はReadyにせず理由を報告する。レビューで判断する未決事項はDraft維持の理由にしない。Workflow失敗は別identityで迂回しない。
- Ready後の通常のReview指摘への修正・再Review・未決事項の議論ではReadyを維持する。重大な問題などで実質的にレビュー可能な状態を失った場合だけDraftへの変更を検討し、その理由を示す。
- Ready 化は Commit / Push の許可を拡大せず、**自動 Merge / APPROVE はしない**。最終報告には Ready 化の実施結果と対象 HEAD SHA を含める。

Consultation-only では従来どおり PR lifecycle mutation を行わない。

## コード探索と Subagent 委譲

Coordinator は、変更対象と依存経路が既に明確な場合、不要な全体走査や Subagent 起動を繰り返さない。軽微な確認は Coordinator または担当 Agent が直接行い、独立した探索が有益な場合だけ委譲する。**Explorer の起動も Repository 全体の走査も標準の必須工程ではない。**

- **探索範囲**：調べるべき問い、関連する Context / Kernel / Capability、既知のファイル・Symbol、期待する成果を具体的に指定する。影響範囲が不明な場合も、まず入口から依存をたどり、理由なく全 Repository を読み直さない。
- **Explorer の利用**：コード探索を独立させる価値がある場合、Codex 組み込みの `explorer` を選択肢とする。探索担当には原則読み取り・報告のみを指示し、ソース編集や GitHub 投稿を委譲しない。追加の Custom Agent / TOML / 常設 Workflow は現時点で導入しない。
- **結果の引き継ぎ**：関係するファイル・主要 Symbol・依存関係・参照すべき仕様を、確認済みの事実と未確認の推測を区別して簡潔に返す。Coordinator と Developer は探索結果を入口として再利用できるが、実装に必要な契約や変更箇所は自ら確かめる。調査ログ全量をそのまま各 Agent に転送しない。
- **レビューの独立性**：Reviewer は調査結果やファイルへのポインタを参照してよいが、Explorer / Developer の結論で独立した設計評価や対象コードの検証を置き換えない。既存の Read-only・検証環境・Bot 投稿の契約を維持する。
- **評価単位**：個別 Subagent の Token Usage ではなく、同等のタスクを終えるまでの Root と関連 Subagent の**総実行コスト**、完了時間、成果・検証品質、人間の介入負担で判断する。Subagent が増えてもタスク全体のコストと品質が改善するなら、それ自体を問題としない。現行の集計では Task / PR ごとの正確な Token 帰属や実作業時間は保証されないため、比較を確定的な因果評価として扱わない。
- **独立Analystの実験**：Target SessionとAnalyst Sessionを別系列に記録し、AnalystがTargetの測定Windowで推論するとQuota比較に交絡が生じることを記録する。非AI Collectorへの実行指示はAnalystが担当してよいが、Coordinatorが計測のためにAnalystを自動起動してはならない。

Explorer を含む Subagent の行動指示は、独立した OS Sandbox や権限制限を新設しない。利用できる機能と実効権限は Codex Client / 親 Session の設定に従う（[Codex Subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)）。必要性が実測できるまで、Explorer 固有の設定や自動計測 Hook は増やさない。

### Tool Response の段階的取得

Coordinator / Developer / Reviewer / Designer は、Tool の結果をモデルへ表示する前に、確認したい問いと必要な証拠を明確にする。**取得範囲とモデルへの出力範囲は区別する。** API が全文を返す場合も、まず必要なフィールドだけを抽出して表示できるか確認する。

- Commit / PR / Workflow の公開確認は SHA、Tree、Author / Committer、Status、URL、変更ファイル、必要な Check 結果など、目的に合うメタデータを優先する。全文 Diff、全 Job Log、巨大な PR Body を無目的に一括出力しない。
- 詳細が必要なら対象 File / Hunk / Log の失敗箇所と関連範囲を読む。Security、Contract、Error、Concurrency、Regression 等の評価に必要な証拠を省略しない。必要なら全体を段階的に確認する。
- 取得済みの Tool Result から再抽出できるなら、同じ Remote Request を理由なく再発行しない。既知の File Path / Symbol / 対象 SHA を探索の入口に使うが、他 Agent の評価・結論を自身の独立判断の代わりにはしない。
- **打ち切られた応答を全文確認済みと扱わない。** 欠けた箇所が判断に必要なら、対象を絞って再取得し、取得できない場合は未検証と明記する。

この規則は検証項目・Tool 回数・出力 Token の上限ではない。証拠の完全性と判断品質が優先される。

### Early Review と Final Candidate Validation

段階的な実装では、Coordinator は **レビューを始める時期**と **最終候補に対して必要な検証を行う時期**を区別して委譲する。Reviewer は検証の必要性を独立して決める。

1. **Early Review（中間 SHA）:** 確認済みの対象 SHA で、変更された Contract、Dependency Boundary、Error、Concurrency、Security、Regression Risk を独立に点検する。静的・差分レビューを先行できるが、問題の再現や重大リスクの確認に必要なら、この段階でも Test / Typecheck / Build / Browser 等を実施する。
2. **Final Candidate（HEAD / Tree 固定後）:** Developer は自身の責務に必要な検証と対象 SHA / 環境 / 未実施事項を報告する。Reviewer は独立した一時 Clone または安全な Detached HEAD Worktree で対象を固定し、Scope と Risk に応じて必要な独立検証を実施する。Developer の成功報告だけで Reviewer の必要な検証を省略しない。
3. **候補更新と再検証:** 中間 SHA から最終 SHA への Diff・依存影響・設定・Fixture・環境を確認し、再実行の範囲を独立して判断する。前の SHA の成功を後の SHA にそのまま適用しない。検証を再利用する場合は何が同一で、何を確認していないか明記する。
4. **不確実性が残るとき:** 実質的変更、広い影響範囲、Security / Concurrency / Contract 上の疑義、検証環境の不一致があれば、追加または中間段階の Full Validation を躊躇しない。
5. **引き継ぎ:** Early と Final のどちらの結果か、対象 SHA / Tree、実行した Test / Typecheck / Build / Browser、未実施と残留 Risk を区別する。

**フル検証の回数制限は設けない。** 独立 Reviewer の検証品質を守りながら、最終候補の確定前に同じ Full Suite を機械的に繰り返すことを標準手順にはしない。

## 委譲された Reviewer のレビュー完了報告

**この節は Coordinator による Reviewer Subagent 委譲の途中経過・最終報告確認を定める。** 単独Reviewerも通常のPRレビュー依頼では上記の投稿デフォルトに従い、明示されたConsultation-onlyだけを除外する。

1. Reviewer が独立した Review Scope の評価を行い、途中の指摘・反論・Developer / Designer による修正・再レビューを、原則 Agent Thread 内でやり取りする。往復ごとの GitHub Review / Comment 投稿は要求しない。
2. Scope の検証・修正往復が一区切りついたら、Reviewer は **投稿直前にPRの最新HEADとBase ref / Base SHAを原則1回確認**し、レビュー済みSHAから進んでいれば、その間のDiff・変更の意味・依存影響を確認する。軽微かつ必要な検証を追加実施できる変更なら、新HEADを新たな検証済みSHAとして明示したうえで投稿してよい。影響が大きい、検証できない、または追加更新が続いている場合は、既に検証したInline Comment を含まない旧SHAへのCOMMENT Reviewを投稿し、後続の変更は未検証と明記する。**最新HEADへの無制限な追従・無限再レビューは行わない。** Reviewer は共有Checkoutや元のReview Targetを変更せず、追加検証は独立環境で行う。投稿自体は専用 `gachakra-cdx-review[bot]` の **Review を原則1回**とし、指摘なしでも報告する。Coordinator や Developer は独立レビューの評価を代筆しない。
3. 対象 PR / HEAD SHA、担当 Scope、実施した検証、発見した問題と解消経緯、残留リスク・未検証事項、最終判断を記録する。対象外の Scope（例: Blob Transport のレビューに対する Dependency Refresh）の検証・マージ許可を暗示しない。
4. 未解決 Blocker、レビュー不能、ユーザーの裁定待ちのまま作業を終了・中断する場合は、根拠と未完了事項を **保留報告**として記録する。重大な問題は投稿時刻を待たず Coordinator に通知し、ユーザー指示や設計上の重要な議論が必要なら途中 GitHub 投稿を例外的に認める。
5. 最終報告後に対象 Scope に関わる HEAD が実質的に更新された場合は必要な範囲を再レビューし、対象 revision を区別して結果を残す。既存 Bot Review の訂正には許可された `--review-id` を使えるが、過去の確認結果を新 HEAD にそのまま移さない。
6. 通常 Review の許可範囲・Bot identity と `scripts/cdx-review.sh` の正式 Review 投稿経路を守る。投稿後は GitHub API で Author / Body / URL / Head を照合し、Coordinator が Architect / User へそのリンクを引き継ぐ。Sandbox や Dispatch の失敗は別 Identity で迂回せず未投稿として報告する。

**Local ReviewからGitHub公開への責務引き継ぎ:** 未公開のLocal Candidateへの「GitHub投稿なし」指示が**未公開段階に限定され**、公開後の投稿も既存の依頼・役割別権限の範囲で許可されている場合、Coordinatorは通常の公開後に必要な**実装を担当したDeveloper / Designer本人によるRole別の承認済み経路での完了Comment**と**Reviewer本人の最終 Review**を未完了事項として引き継ぐ。「このレビュー結果はGitHubへ投稿しない」等の明示的な禁止は、その適用範囲に従って公開後も維持する。明示された未公開段階の終了と継続中の禁止の解除を区別する。**Commit / Push・Ready化・CI成功だけを、継続中の投稿禁止の解除や新たな投稿許可とみなさない。** 指示の適用範囲が不明なら投稿せず、未投稿の理由を報告し、必要に応じて確認する。ただし通常の公開PRレビューとして投稿許可が既に成立している場合、追加の確認は要求しない。Coordinatorは公開フェーズへ移る時点で投稿義務と未完了事項を再確認し、Push・Ready化・CI完了だけでTaskの最終報告を完了扱いにしない。Reviewerは公開HEAD / Treeとレビュー済み候補を照合し、変更の意味・Scopeに応じて必要な範囲を再検証する。Coordinatorは投稿された報告のURL、投稿者Identity、対象PR / HEADを確認してArchitect / Userへ引き継ぎ、未投稿の場合はその指示・理由を明示する。明示されたConsultation-onlyや公開後も投稿しない指示は優先し、既存Bot経路・権限・PR単位のCommit / Push許可は変更しない。

**Consultation-only は引き続き投稿しない。** この規則のために追加の Reviewer Agent、Workflow、GitHub App 権限、コード公開経路を作らない。

## Designer の編集範囲と実画面検証

最初の UX 改善では全画面の作り替えを先行させず、[DESIGN.md](../../DESIGN.md) に沿って既存 Visual Identity と主要 User Flow を観察し、根拠ある小さな改善を提案する。初回 UX Audit は方針候補であり、文書追加と同時に UI 全体を改修する指示ではない。

| 対象 | 原則 |
|---|---|
| CSS / SCSS、Vue `<style>`、Semantic HTML、ARIA | 編集可 |
| Vue `<template>`、Layout、Presentational Component | 編集可 |
| `v-if` / `v-for` / `v-model`、Component の組み合わせ | **Application Semantics を変えない範囲**で編集可 |
| Vue `<script setup>`、Presenter、ViewModel | 原則 Developer が担当 |
| UseCase / Execution / Domain / Infrastructure / HTTP Schema | Designer は独断変更しない |

Designer が UX 上必要な動作変更に気づいた場合、問題点・提案・理由を共有し、Developer と実装を調整します。Command 実行条件、Form Validation の意味、Execution Lifecycle、Error Semantics、状態の二重管理は禁止事項として維持します。

Browser を使える場合は Desktop / Mobile、Keyboard / Focus、レスポンシブ、Loading / Error / Empty 表示、長文、Overflow、コントラストなどを確認します。**実際に観測していない画面検証を「実施済み」とは報告しません。**

同じ Vue SFC を Developer と Designer が同時に編集すると競合するため、同一ファイルは原則として作業順序を調整します。独立ファイルなら並列化できます。

## GitHub 操作と Bot Identity

Agent の会話 Thread と GitHub の投稿 identity は別です。専用の helper → `workflow_dispatch` → Actions 内で GitHub App installation token を発行する経路を使用します。

| 役割 | Bot | 主要な経路 |
|---|---|---|
| Developer | `gachakra-cdx-develop[bot]` | `cdx-develop.yml`、`scripts/cdx-develop*.sh` |
| Reviewer | `gachakra-cdx-review[bot]` | `cdx-review.yml`、`scripts/cdx-review*.sh` |
| Designer | `gachakra-cdx-design[bot]` | `cdx-design.yml`、`scripts/cdx-design*.sh` |

Developer の公開経路は `cdx-develop*` に統一しました。旧 `cdx-dev*` workflow / helper、旧 Actions 設定への fallback、実操作での旧 App slug 受け入れは廃止しています。過去のセッションは最新 Remote と `AGENTS.md` を読み直してから現在の helper を使って再開します。過去の Bot actor 名は履歴集計にだけ残し、公開操作の認可には使用しません。実操作の検証記録とマージ後の Actions 設定廃止手順は [Bot 移行記録](codex-github-app-migration.md) を参照してください。

独立した従来の Codex チャットでは、開始時の役割を固定します。**Coordinator 運用に限り、明示的に委譲した役割に応じて専用経路を呼び分けます。** Coordinator 自身に任意の Bot なりすまし権限を与える設計ではありません。

- GitHub App Private Key を Agent に渡さず、Actions Secrets だけで管理する。
- Local CommitとRemote Publicationは**対象Task・PR・Operation単位の別々のユーザー許可**を必要とする。上記の一括委任契約はその範囲内の両者を含む。独立実装依頼だけではLocal CommitもRemote Publicationも許可されない。ユーザーの明示制限を優先し、別Task・追加PR・委任範囲外へ拡張しない。
- Workflow が対象 PR / Branch / HEAD SHA と許可済み Operation を検証する。Merge、任意 API 書き込みは許可しない。Review State の選択条件は GitHub Operations に従う。
- Bot の操作が失敗しても、別 identity や個人 token へ勝手に切り替えない。
- Designer 用 Workflow は `.github/`、`.codex/`、`scripts/`、ルート `AGENTS.md`、`docs/agent/` への**直接の Patch Publication**を拒否する。ただし、同一 Repository・Base `main`・期待 Head SHA 固定の `update-branch` Named Operation で最新 `main` を取り込むことは許可する。GitHub Operations の契約（`github-operations.md`）に従い、通常の保護パス検査は解除しない。

## 議論・履歴・継続コンテキスト

履歴は次の3か所に分けて保持します。

1. **Agent Thread**：調査や議論の途中経過、判断形成のための情報。
2. **GitHub PR Discussion**：確定したレビュー結果、重要な反論・判断待ち事項、修正理由、設計案・代替案。Coordinator 委譲 Reviewer の途中の往復は原則 Agent Thread に留め、最終報告（または保留報告）を GitHub に残す。
3. **Architecture / Agent Documentation**：確定した、継続的に適用する規則。

設計議論 PR と後続の実装 PR はリンクして、なぜその判断に至ったかを追えるようにします。Coordinator の要約だけを唯一の履歴にはしません。

`.codex/agents/*.toml` は**役割定義の永続化**であり、**サブエージェントの会話 Thread が PR をまたいで自動的に継続される保証ではありません**。実際に使用する Codex クライアントで再利用・スレッド閲覧・Browser/Tool 利用・共有 Workspace を検証し、確認できるまでは独立チャットも運用可能なまま維持します。

## Coordinator から Architect への引き継ぎ

最終報告には、PR / Commit リンク、実施したテスト、Browser で実際に確認した内容、各 Agent の独立した評価、採用した修正・代替案、残った異論、Architect の判断が必要な点を含めます。Coordinator が通常 PR Review を委譲した場合、Reviewer 専用 Bot の最終 Review / 保留報告が PR に記録されたことを確認し、その URL と対象 HEAD SHA を添える。

導入前後の効果は [Codex / GitHub の定量計測](codex-metrics.md) に従って比較します。**Coordinatorは計測のためにAnalystを自動起動しません。** ユーザーから直接起動された独立Analystは非AIの収集Scriptを実行・分析でき、その推論コストはTarget実験とは分けて扱います。品質指標を単なるコメント件数だけで評価しません。
