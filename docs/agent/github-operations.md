# GitHub Operations — 恒久的な契約の移行準備

この文書は、Repository の **Branch、Commit / Push、PR 作成・更新・Ready、PR コメント、Review、Bot / Workflow への公開操作**について、操作の契約と例外を所有するための文書です。Agent 間の委譲・独立検証の協働規則は [Codex Multi-Agent 運用](codex-orchestration.md) が、GitHub App の改名・過去の検証経緯は [GitHub App 移行記録](codex-github-app-migration.md) が所有します。

**移行段階の重要な制約:** 現時点では後述の **`Branch naming` 以降の既存 GitHub 操作規則**を [Root AGENTS.md](../../AGENTS.md) から**移植しており（Publication Security の変更は Root と同期して更新済み）**、Root を削除・短縮していません。Root が現行の共通規則であること、相談だけでは GitHub 操作の許可が成立しないこと、明示的なユーザー許可・Bot Identity / Helper・Secret 非露出・Review 権限に関する例外を**変えない**ことを優先してください。差異を見つけた場合は自動的に片方を正として変更せず、条文を照合して修正します。

**採用前の Gate:** [#73 の移動先対応表](../plans/agent-instruction-migration/rule-migration-map.md)と [移行チェック表](../plans/agent-instruction-migration/implementation-checklist.md)に基づき、細目・例外の保存、Role 別読み込み、Helper / Workflow の実装との一致を検証してから、Root の重複条文を減らします。未レビューの候補 Root を先に有効化しません。

**旧規則の移植部分:** 下記の **`Branch naming` と、それ以降の既存 GitHub 操作規則**は、`main@a3de36271527cb77e9796b7bd0a22232da49539c` の `AGENTS.md` L465–472 と L512–650 から移植しています。Publication Security の現行契約に関わる条文は Root と同期して更新します。一方、ここから `Branch naming` までの **Designer `update-branch` は本 PR で追加した独立の Named Operation 契約**です。移植済み旧規則の権限は変更せず、新設操作だけを限定的に追加しています。

---

## GitHubに保存する情報の保護（全Role共通）

**ユーザーとの実行Session内の開示と、GitHubへの保存・将来の公開は別の境界**とする。現在PrivateのRepositoryでも、後日Public化、権限付与、外部連携等によって閲覧範囲が変わり得るため、同じ規則を適用する。Coordinator / Developer / Reviewer / Designer / Independent Analystを含め、GitHubへ内容を送るすべてのAgentが対象となる。

- **保存対象を限定する:** Code、設定、Documentation、Commit Message、PR本文・差分、Issue / PR Comment、Review、Report、添付Artifact、Bot / Workflowの送信内容に、個人環境の絶対パス（ホーム・作業Clone・一時Worktree等）、Codex等のSession ID、Raw Session / Toolログ、ローカルログファイルの実パス、個人環境固有の識別子を意図せず含めない。API Key、Token、秘密鍵、認証情報などのSecretは公開しない。
- **必要なEvidenceを失わず匿名化する:** Repository内の相対パス、公開して差し支えないCommit SHA、Role名、時刻や集計値、`<shared-checkout>` / `<verification-clone>`等の匿名ラベルで説明する。個人情報を含む絶対PathをMarkdown Link、引用、コードブロック、生成ファイル名等に埋め込んで再公開しない。原証拠と匿名ラベルの対応は許可されたローカルの非公開記録に留める。匿名化で検証に必要な意味が失われる場合は、公開せずユーザーに公開方法を相談する。
- **Preflightの報告先:** 実際のWorktree絶対パス、Branch、HEAD、未コミット変更等をユーザーへ実行Session内で伝える既存のCheckout Preflightは維持する。その報告をGitHubのPR・Reportへそのまま複写しない。
- **送信前検査の責務:** 編集・公開するAgent自身が、実際に送信する差分（Staged / Publication Patchと新規ファイルを含む）、Commit Message、PR / Review / Comment本文、生成物や添付対象を確認する。Repository全体の無差別なRawログ収集や、機密文字列の全文出力は検査方法として要求しない。`git diff --check`やTest成功だけでは情報漏洩検査の代替にならない。Coordinatorは委譲成果の受領時と公開完了報告時に、対象と公開内容の確認状況を照合する。Reviewerは自身が投稿するReviewを確認し、許可された独立Reviewの範囲で公開Diffへの懸念を指摘できる。
- **誤掲載時:** 追加の転載を止め、該当する公開箇所・公開範囲・現行Branch履歴とGitHubに残る参照を区別してユーザーへ報告する。現Treeの伏せ字化やForce PushだけでGitHub上の旧Commit・PRイベントが完全に消えるとは扱わない。無断のBranch削除・History Rewrite・PR削除は行わず、対応方針の判断を求める。問題の文字列をGitHubのコメントやReportへ再掲しない。

本節はGitHubへの保存・Publication境界の共通規則を所有する。AnalystのRaw Evidence保管、Quota Timeline、公開用集計の詳細は[Independent Analyst](analyst.md)と[Codex Metrics](codex-metrics.md)を引き続き適用する。既存のBot Identity、権限、Commit / Push承認、ReviewerのRead-only境界は変更しない。今回の事象の原因・Rule Routingの不足を踏まえた追加の改善はIndependent Analystの分析後に別途検討する。

## Designer PR の `update-branch` — 最新 `main` の取り込み専用

Designer の通常の Patch / Commit / Push 操作では、`.github/`、`.codex/`、`scripts/`、ルート `AGENTS.md`、`docs/agent/` は引き続き**変更禁止**とする。この制限を緩めずに、**Designer がユーザーから操作許可を得た task に紐づく PR**について、GitHub が最新 `main` を PR Head へ取り込む Named Operation を許可する。**Task との関連・ユーザーの許可は呼出側の確認事項**であり、Workflow は PR author / Designer 所属を証明しない。Workflow が機械的に保証するのは同一 Repository、Base `main`、Open / 未 Merge、予約 Head Branch の拒否と、明示された Head Ref / SHA の一致である。

- 操作は `bash scripts/cdx-design-pr.sh update-branch <PR_NUMBER> --expected-head-ref <HEAD_BRANCH> --expected-head-sha <40文字SHA>`。対象 Worktree 上の task branch と HEAD が一致するときは両 Selector を省略可能。別 Worktree や Detached HEAD から対象 PR を扱う場合は両 Selector を明示する。
- `scripts/cdx-design-pr.sh` は `.github/workflows/cdx-design.yml` に `operation=update-branch` と PR Number、Expected Head Ref / SHA のみを dispatch する。`--ref main` のみ許容し、変更対象 PR の Head Selector とは区別する。
- Workflow は App Token 発行前に Named Operation と非 Secret Input を検査し、**`expected_head_ref` と `expected_head_sha` の両方を必須**とする。発行後に実際の PR の Head Ref / SHA、Repository、`state=open`、`merged=false`、`base.ref=main` を検証する。`main` / `master` を Head とする PR は期待 Selector が一致しても拒否する。他 Repository / Fork、閉鎖済み PR、違う Base、Ref / SHA の変わった PR も拒否する。
- GitHub `PUT /repos/{owner}/{repo}/pulls/{pull_number}/update-branch` に `expected_head_sha` を渡し、GitHub 側で最新 Base を統合する。Workflow は Arbitrary Merge / Push / Rebase / Force Push を行わない。競合・Base 変更・SHA 競合・Permission Error は失敗として扱い、別の Identity や Token で迂回しない。
- Designer Bot の App Permission は既存の範囲内とし、**この Named Operation に限り** `Pull requests: write` と `Contents: write` の Installation Token を発行する。他の通常 Comment / Review / PR Metadata 更新の `Contents` 権限は拡大しない。
- `main` で承認済みの保護対象変更が PR Branch に入ることは、Designer がそのファイルを直接編集・削除・Rename できるという意味ではない。必要な事前確認・Review・PR ごとの操作許可は維持する。

**委任済みOperationの許可:** 通常のCoordinator実装依頼または明示的一括委任によって対象Task・PRの公開許可が成立し、その遂行に必要な**同一PRへの最新`main`取り込み**が委任範囲に含まれ、ユーザーの制限がない場合、`update-branch` の操作許可は対象PRについて事前に成立する。Coordinator配下のDesignerは同じ操作の都度承認を求めず、許可範囲・Remote HEAD・Workflow条件を確認して進める。独立Designerで許可がまだない場合は確認する。Codex Desktopの実行承認UIを当該GitHub Operationの明示許可として兼用できるのは、**対象PR番号、`update-branch`がRemote PR Headを変更する操作であること、およびそのPRへの1回限りの承認範囲**がユーザーに実際に表示され、その操作への明示承認を得た場合だけとする。**コマンド実行・Sandbox / Networkの一般的な承認だけではGitHub更新の許可にならない**。UIの表示内容・承認範囲を確認できなければ会話で対象PRとOperationへの許可を取り、許可成立まではRemote変更を実行しない。Prefix / Session等の再利用可能な実行承認を別PR・別OperationのGitHub許可へ拡張しない。拒否・未確認なら、許可を要しない調査や検証計画の整理のみ進められる。

**Codex Desktopの承認UI（試験用）:** [任意で有効化する`.rules`サンプル](examples/designer-update-branch.rules)を用意する。これは`docs/agent/examples/`内の**非アクティブな例**であり、`.codex/rules/`へ無条件に配置しない。Codexの`prefix_rule(decision = "prompt")`は**対象コマンドの実行ポリシー判定**であり、GitHub Mutationへの業務上の承諾やRole・Taskの一括委任を自動判別しない。Project全体で常時有効化するとCoordinatorまで停止し得るため、独立Designerの試験時のみ有効化する。承認UIはSandbox外のコマンド実行時やClient設定に依存し、発生を保証しない。DesktopでのRule読込・Prompt発生・実行再開は**未実測**とする。検証には`codex execpolicy check --rules docs/agent/examples/designer-update-branch.rules -- bash scripts/cdx-design-pr.sh update-branch 77`等を使い、実行前に対象PR・期待HEADと既存Operation許可を照合する。

### 単独 Designer 作業時の順序とローカル Merge の扱い

1. **先に Remote の PR Head を確認する**。必要な Commit / Push のユーザー許可を持つ場合、対象 PR の Ref / SHA を指定して `cdx-design-pr.sh update-branch` を Dispatch する。`main` の取り込みは GitHub 側で行い、Designer Bot の通常 Patch Publication を通さない。これにより保護対象 `AGENTS.md` / `.codex/` / `docs/agent/` を含む `main` の変更も、Designer が直接編集せずに取り込める。
2. Dispatch 完了の報告だけで取り込み成功と判断しない。Workflow の完了と PR の **Remote Head SHA が実際に更新されたこと**を確認してから、独立した Designer 作業環境で `git fetch origin` して作業を継続する。
3. Remote が進んだあと、Local Branch を安全に Fast-forward できるなら `git merge --ff-only origin/<TASK_BRANCH>` で同期する。**未コミット UI 変更を持つ場合は、それを保護したまま同期可能か確認する。** Local で先に独自の Merge Commit が作られていたり Branch が分岐していたりする場合、`reset --hard` / 強制 Push / 自動 Rebase で解決しない。
4. **すでに Local で `main` 統合 Commit を作った場合**、`update-branch` はその Local Commit を Remote へ Push する操作ではない。Local Merge Commit の Publish まで行うには別の安全な Bot Operation が必要で、現在の Named Operation に暗黙的な任意 Push 権限はない。既存 Workflow の `--merge-main-sha` は未完了 Merge の検証経路であり、作成済みの Merge Commit を Push する API ではない。
5. 操作や同期ができないときは、対象 PR / Remote SHA / Local Commit・未コミット変更の状態を報告し、許可されていない個人 Token・他 Bot・Force Push で Workflow を迂回しない。

**この操作は GitHub App の新しい広範な Permission の追加ではなく、既存の `Contents: write` / `Pull requests: write` を使う、対象を固定した Named Operation の追加である。**


## Branch naming

- 通常の機能実装: `feature/...`
- Bug fix: `fix/...`
- 振る舞いを変えない構造変更: `refactor/...`
- Agent instruction、CI、設定、依存更新など feature/fix/refactor に属さない保守作業: `chore/...`
- Documentation は通常、対応する feature / fix / refactor に含める。Documentation だけのための branch category は要求しない。

## GitHub development operations

**Coordinatorは委任型、独立Developer / Designerは対話型。** Coordinatorは合意済みTaskの開発Lifecycleを完遂するための運用であり、独立実装者はユーザーが実装の各区切りで差分・検証結果を確認し、必要な設計判断や修正指示を行うための運用である。

Local CommitとRemote Publicationは対象Task・PR・Operation単位のユーザー許可を必要とする。**Coordinatorへの対象Task・既存PRを特定した通常の実装・修正依頼は、そのPRの通常の開発Lifecycleを一括委任する明示的な許可として扱う。** 実装・検証、必要に応じたLocal Commit、Remote Commit / Push、PR公開・必要な更新・Ready化、実装を担当したDeveloper / Designer本人によるRole別の承認済み経路での完了Comment、Independent ReviewとReviewer本人の Review投稿、指摘修正・再Commit / Push・再Review、完了報告までを含む。操作ごとの列挙や再承認は不要。CoordinatorというRole名だけ、単なる相談・評価依頼、対象Task・PRが特定できない依頼から公開許可を推定しない。**ユーザーがローカル作業限定、Commit / Push禁止、投稿禁止、事前確認、Draft維持等の制限を明示した場合は、その適用範囲で通常の一括委任より優先する。継続中の制限はユーザーの明示的な解除まで守る。明確に指定された期間・終了条件の満了は解除と区別し、その後のOperationの許可が既に成立している場合は追加承認を求めない。** 独立Developer / Designerへの通常の実装・修正依頼のみでは公開を許可せず、従来の段階的承認を維持する。

- 独立Developer / Designerへの通常の実装・修正依頼は編集・検証までを許可する。実装・修正の一区切りごとに差分と検証結果を会話内で提示し、ユーザーが確認・判断できる状態を維持する。許可されていないLocal CommitやRemote Publicationを先行しない。既に明示的に許可された対象変更・Operationについては、その許可範囲と確認条件に従う。
- Local Commit（ローカル履歴の変更）とRemote Publication（GitHub上のCommit / Push、Code公開に伴うPR作成・更新等）は異なるOperationであり、それぞれユーザーの許可を必要とする。Local Commitの許可だけではRemote Publicationを許可しない。Remote Publicationの許可だけでLocal Commitを必須工程としたり、未許可のLocal Commitを行ったりしない。両者を一括して明示許可する指示は有効とする。Coordinatorの一括委任はその範囲内の両Operationを含む。Local Commitは任意であり、既存のRole別Bot / Workflowの公開経路・同期契約を維持する。別途許可された質問・議論・通常の対象PR Review等の投稿契約は変更しない。Consultation-onlyではSource編集・Local Commit・Remote Writeを行わず、ユーザーの明示制限を優先する。許可を他者の変更の無断取り込み、履歴の書き換え、別Task、Bot経路の迂回へ拡張しない。
- **通常のCommit指示の解釈:** 独立Developer / Designerに対する「コミットして」「適切な粒度でコミットして」等の通常のCommit指示は、対象Task・Branch・公開する差分が特定され、継続中の明示制限に抵触しない場合、既存のRole別Bot経路による当該差分のRemote Commit / Pushの許可として扱う。Pushの再承認やLocal Commitを要求しない。意味のある変更単位に分け、Commit数の最小化を目的としない。明示的にLocal Commitのみを指示された場合はローカル履歴の変更に限り、Remoteへ公開しない。対象や許可範囲が不明な場合は確認し、単なる実装依頼・差分の評価だけから公開許可を推定しない。通常のCommit指示だけで別Task・追加PRの作成、Ready化、Review投稿、Merge等の別Operationの許可を拡張しない。既に成立した許可はその範囲で維持する。
- **認可とPatch Publicationの実行可能性は別である。** 通常のBot Patch Publication（`scripts/cdx-develop.sh` / `scripts/cdx-design.sh`）は現在のHEADを`source_sha`とし、HEADに対するWorking Treeの差分を送信してRemoteでBot名義のCommitを生成する。通常経路で公開する予定なら、Remoteから取得可能で既存の対象Branch HEADと一致する等、Workflowのsource SHA条件を満たすHEADを保持し、公開対象を未Commitの差分としてHelperに渡すことを原則とする。両Operationが許可済みでもLocal Commitを先行させる必要はない。未公開Local Commitがある場合は履歴・差分を保護し、適切な許可済み既存公開経路の有無を確認する。未対応ならBlockerとして報告し、無断のreset / rebase / force-push、個人Tokenや別Identity、Workflowの迂回で解決しない。既存のMain Merge等の専用経路・検証条件は維持し、新しい公開権限や追加承認段階を導入しない。
- Coordinator配下で一括委任に基づく許可が成立している場合は独立実装者の確認待ちを適用せず、Coordinatorが委譲時に対象Task・PR・許可Operation・明示制限を伝える。
- 許可範囲はTask・PR単位で管理する。既存の対象PRへの通常のCoordinator実装依頼、または同じTaskで最初に作成するPRの公開まで明示した依頼では、そのPR内の修正・再Commit / Pushで段階ごとの再許可を要求しない。別Task・追加PR・当初のScope外へは持ち越さず、新たな依頼または明示許可を得る。同じチャット・Branchの継続やタイトルのPR番号だけで範囲を広げない。Merge、Reviewer以外による Review State の決定、Secret実値の確認、Sandbox権限拡大等の独立した承認を要する操作は含まない。必要な個別Execution Approvalの申請自体を禁止するものではない。Task Authorizationとの区別は[Codex Orchestration](codex-orchestration.md)に従う。

GitHub への書き込みに使う Bot は、独立したチャットでは最初にユーザーが指定した役割に固定する。Codex Coordinator では明示した delegated role の専用 workflow/helper に限って GitHub 書き込みを行う。Coordinator 自体に書き込み identity は持たせない。詳細は `docs/agent/codex-orchestration.md`。

- dev / 実装者のチャットでは、commit / push、Pull Request 作成、通常の Pull Request コメントを `gachakra-cdx-develop[bot]` で行う。
- reviewer / レビュアーのチャットでは、Pull Request review を `gachakra-cdx-review[bot]` で行う。通常の Pull Request コメントが必要な場合も dev Bot へ切り替えず、review Bot 用の投稿経路がなければその旨を報告する。
- 役割が不明な独立チャットは確認する。Coordinator も delegated role を明示し、他 identity を任意に使用しない。
- Designer の実装・UIレビュー・議論は `gachakra-cdx-design[bot]` と `scripts/cdx-design.sh` / `scripts/cdx-design-pr.sh` / `scripts/cdx-design-comment.sh` / `scripts/cdx-design-review.sh` を使用する。CSS / HTML / Vue template/style の変更は認めるが Application Semantics は Developer と調整する。

Code / documentation / configuration の変更を commit / push し、必要に応じて Pull Request を作成する場合は、Repository の `.github/workflows/cdx-develop.yml` を使用し、`gachakra-cdx-develop[bot]` identity から操作する。

- Coding Agent / Codex は `CDX_DEVELOP_PRIVILEGED_PRIVATE_KEY_V1` を直接扱わない。
- GitHub App private key を prompt、comment、log、artifact、repository file に出力しない。
- Development operation は `scripts/cdx-develop.sh` から workflow_dispatch する。
- 全 Role の送信 Helper は [Publication Security](publication-security.md) の検査・Repository Binding・main 限定を必須とする。検査失敗や未移行環境では停止して報告し、別経路で迂回しない。
- `main` / `master` へ直接 commit / push しない。
- branch name は Repository の Branch naming rule に従う。
- Commit / push のみ行う場合は `bash scripts/cdx-develop.sh <BRANCH_NAME> "<COMMIT_MESSAGE>" --path <REPO_RELATIVE_PATH>` を使用する。
- Pull Request まで作成する場合は `bash scripts/cdx-develop.sh <BRANCH_NAME> "<COMMIT_MESSAGE>" --path <REPO_RELATIVE_PATH> --pr-title "<PR_TITLE>" --pr-body "<PR_BODY>"` を使用する。
- Pull Request の base が `main` 以外の場合は `--base <BASE_BRANCH>` を明示する。
- 通常の Patch Publication は `--path`（共有 Working Tree、複数指定可）または `--all-changes`（全変更が当該 Task の専用 Working Tree のみ）を必須とする。同一 File 内の他者の変更は自動分離されない。temporary Git index を使用し、実 staging area は変更しない。
- workflow は patch 生成元の commit SHA と target branch の current head を照合し、branch が移動している場合は stale patch を適用しない。
- 既存 branch へ差分を伴う最新 main を取り込む場合は、local で `git merge --no-commit --no-ff origin/main` の conflict を解消し、`scripts/cdx-develop.sh ... --merge-main-sha <MAIN_SHA>` を使用する。helper は一致する `MERGE_HEAD` と解消済み tree を要求し、workflow は最新 main / target head / tree を照合して Bot identity の二親 commit を通常 push する。base は main、target は既存 branch に限定する。通常の development publication の ancestry guard は維持する。
- 特権 Workflow の実行元は `main` に限定する。`--ref main` は省略可。公開先 Task Branch とは別概念であり、未 merge Workflow の検証は App Credential を使わない CI / fixture で行う。
- helper / workflow が失敗した場合、別 identity で直接 commit / push / Pull Request 作成して迂回しない。失敗理由を報告する。
- Pull Request review の投稿・編集は development operation に含めず、後述の `gachakra-cdx-review[bot]` workflow を使用する。

### Commit Attribution

GitHub App の認証・権限・Role と、Git Commit の Author / Committer metadata は別の契約である。Developer / Designer の公開 Commit は従来どおり専用 Bot 経路のみを使い、Author / Committer Email は App の noreply を維持する。設定済みなら Role 別 Author Name を両者に用い、未設定なら従来の Bot login を用いる。

ユーザーと実質的な共同設計・実装を行った変更では、通常の公開 Helper `scripts/cdx-develop.sh` / `scripts/cdx-design.sh` に `--co-author` を付ける（解決済みの二親 Merge Commit も対象）。純粋な自動処理や機械的な同期には付けない。個人 Name / Email を Agent が Commit Message や dispatch input に直接組み立てず、Workflow が Repository Variables から標準の `Co-authored-by:` Trailer を付加する。同一 Trailer の重複を避ける。この指定は公開許可を追加せず、Reviewer の Code 公開権限も付与しない。

Repository 管理者が設定する公開専用 Attribution metadata（Credential / Secret ではなく、Git 履歴や Actions Log に公開され得る値）:

| Role | Author Name Variable | Co-author Email Variable |
|---|---|---|
| Developer | `CDX_DEVELOP_AUTHOR_NAME` | `CDX_DEVELOP_CO_AUTHOR_EMAIL` |
| Designer | `CDX_DESIGN_AUTHOR_NAME` | `CDX_DESIGN_CO_AUTHOR_EMAIL` |
| Reviewer（将来用・現行では未使用） | `CDX_REVIEW_AUTHOR_NAME` | `CDX_REVIEW_CO_AUTHOR_EMAIL` |

Co-author Name は共通の `CDX_CO_AUTHOR_NAME` を用いる。両方未設定なら Trailer は追加しない。共同作業を指定した場合に片方だけ設定されている、または設定値が不正なら Commit を作成せず失敗として報告する。公開用に検証済みの Email のみを設定し、実際の設定値や認証・連絡用 Email は Repository にハードコードしない。設定されていても共同作業の指定がなければ自動追加しない。既存の Publication Guard、Role 権限、保護 Path、SHA / Tree 検証、承認境界を維持する。

Co-author Email は ASCII の dot-atom local part（`+`、`&`、`!` 等を含む）と、ドットで区切った DNS 形式の domain labels を受け付ける。local part は最大64バイト、domain label は各最大63バイト、アドレス全体は最大254バイトとする。人間向け GitHub noreply は通常形式で受け付けるが、GitHub App `[bot]` noreply は共同著者欄では受け付けない。Quoted local part、IP literal、単一 label、空 label、先頭・末尾がハイフンの label は対象外。形式検証は Email の所有・Verify 状態を証明しない。Git が Author / Committer identity を正規化して設定値を保持できない場合も Commit 前に失敗する。Commit Message の `---`、末尾の `#` 行や旧来の `Conflicts:` ブロックは本文として扱う。Git が認識した既存 Trailer と共同著者を末尾の一つの Trailer block に保持し、`git interpret-trailers --no-divider --parse` で既存 Trailer の順序・内容と共同著者一件を検証する。共同著者付与時は境界検出用に予約した U+001F を含むメッセージや、Trailer の保持を確認できない入力を拒否する。

Repository Variables は管理者が公開を承認した metadata に限定する。Helper の Publication Guard は送信される Patch と dispatch metadata（`--co-author` の指定を含む）を検査するが、後段で Workflow が取得・追加する Bot 名や Co-author 値はその検査範囲外であり、Workflow で形式を検証する。Actions は形式検証前に step の環境変数を表示する場合があるため、未承認の個人情報・Credential・Secret は設定しない。最終 metadata まで Secret Scan の対象とする契約ではない。

## GitHub pull request conversation comments

Pull Request の通常コメントは、現在のチャットで指定された bot role と同じ identity から投稿・編集・削除する。

- dev / 実装者による実装後のコメント（完了報告・変更内容・検証結果等）は、原則として対象変更の push 成功と remote branch への反映を確認してから投稿・追記する。
- dev / 実装者は push 前の PR コメントを原則行わず、質問・意見・議論・実装判断に必要な確認を例外とする。未 commit / 未 push の実装状況や検証結果は、このチャットで報告する。
- コメントの投稿時期についてユーザーの明示指示がある場合は、その指示を優先する。

dev role では `scripts/cdx-develop-comment.sh` から `.github/workflows/cdx-develop.yml` を dispatch し、`gachakra-cdx-develop[bot]` を使用する。

- 新規投稿は `bash scripts/cdx-develop-comment.sh <PR_NUMBER> "<COMMENT_BODY>"` を使用する。
- 既存コメントの編集は `bash scripts/cdx-develop-comment.sh <PR_NUMBER> --comment-id <COMMENT_ID> "<COMMENT_BODY>"` を使用する。
- 既存コメントの削除は `bash scripts/cdx-develop-comment.sh <PR_NUMBER> --delete-comment-id <COMMENT_ID>` を使用する。
- 編集・削除できるのは `gachakra-cdx-develop[bot]` 自身が投稿し、かつ指定 PR に属する conversation comment のみ。workflow は mutation 前に owner と PR association を検証する。

reviewer role で通常コメントが必要な場合は `scripts/cdx-review-comment.sh` から `.github/workflows/cdx-review.yml` を dispatch し、`gachakra-cdx-review[bot]` を使用する。

- 新規投稿は `bash scripts/cdx-review-comment.sh <PR_NUMBER> "<COMMENT_BODY>"` を使用する。
- 既存コメントの編集は `bash scripts/cdx-review-comment.sh <PR_NUMBER> --comment-id <COMMENT_ID> "<COMMENT_BODY>"` を使用する。
- 既存コメントの削除は `bash scripts/cdx-review-comment.sh <PR_NUMBER> --delete-comment-id <COMMENT_ID>` を使用する。
- 編集・削除できるのは `gachakra-cdx-review[bot]` 自身が投稿し、かつ指定 PR に属する conversation comment のみ。review submission 自体の作成・編集は後述の `scripts/cdx-review.sh` を引き続き使用する。

共通方針:

- 複数行の本文は stdin から渡してよい。
- Comment / Review の特権 Workflow も `main` に限定する。未 merge Workflow の検証は非特権 CI で行う。
- GitHub App private key は workflow 内だけで扱い、helper から直接利用しない。
- helper / workflow が失敗した場合、別 identity で投稿・編集・削除して迂回しない。失敗理由を報告する。
- 他 identity の comment ID を指定しても編集・削除しない。
- Pull Request review と通常の conversation comment は別 operation として扱う。

## Pull Request 本文と進捗の記録

Pull Request の本文は、**変更の目的・設計意図・対象範囲・受け入れ条件・長期的に残す判断や既知の制約**を記載する。
「Draft / 実装前」「変更は文書のみ」「テスト未実行」「現在のコミット件数」「最新 head のテスト件数」など、
実装やレビューのたびに古くなる **進行状態・暫定情報は本文に固定しない**。
GitHub の Draft / Ready / Merged は Pull Request の状態で表現する。

- **進捗報告・追加 Commit / Push・CI の完了・レビュー依頼／指摘／再レビュー／修正完了のたびに PR 本文を更新しない。** 本文更新は目的・設計意図・対象 Scope・受け入れ条件・長期的な制約など、本文に保持すべき内容が実質的に変わった場合に限る。定型的な進捗報告のために本文を編集する必要はない。
- 実装途中の重要な進捗、commit SHA、特定の head に対する test / typecheck / build / Browser の結果、
  Ready 判断、確定したレビュー結果や外部判断を必要とする議論は **PR conversation / review コメントで時系列に記録**する。
  ただし **Coordinator が委譲した Reviewer と Developer の途中の指摘・修正・再レビューの往復**は、
  原則 Agent Thread 内で扱い、往復ごとに GitHub へ投稿しない。担当 Review Scope の最終結果は
  Reviewer 自身が専用 Bot で投稿する。単独 Reviewer チャットの通常PRレビューも投稿までを標準とし、相談専用の明示指示は除外する。
  検証結果は対象 commit SHA と実際に実行した環境を明記し、過去 head の実績を後続 head へ流用しない。
- PR 本文から記録を案内したい場合は、具体的な review / コメントへのリンクまたは Conversation を参照先として示す。
  繰り返し「最新の結果」と書き換えなければならない本文にはしない。
- **PR 本文に存在しない検証結果を捏造しない**。レビューは差分と関連コメントの実績を合わせて評価する。

この原則は Development PR 作成・本文更新の双方に適用する。長い実装指示は必要に応じて
`docs/plans/` へ置いてよいが、その文書にも GitHub の Draft / Ready と競合する一時的な状態を
本文見出しとして重複管理しない。

## GitHub development task pull request lifecycle

現在の development task に紐づく PR の lifecycle は `scripts/cdx-develop-pr.sh` から `.github/workflows/cdx-develop.yml` を dispatch し、`gachakra-cdx-develop[bot]` として管理する。

```text
Development task → branch / commits → task-associated PR
→ gachakra-cdx-develop[bot] による lifecycle 管理 → Ready for review
→ gachakra-cdx-review[bot] による review
```

- named operation は `create` / `update-title` / `update-body` / `ready-for-review` / `convert-to-draft` / `close` / `reopen` のみ。create は `--draft` による draft PR 作成に対応する。commit / push と同時に PR を作成する既存の `scripts/cdx-develop.sh --pr-title ...` 経路も維持する。
- PR author は操作条件にしない。ユーザーが GitHub UI から作成し、同じ development task で実装を継続する PR も対象に含める。
- 対象 PR は操作前にこの chat の task と紐づくことを確認する。helper は current branch / HEAD を expected head ref / SHA として既定で渡す。別 ref の関連 PR を扱う場合は、task 内で根拠を確認して `--expected-head-ref` / `--expected-head-sha` を明示する。
- Workflow は current repository のみを対象にし、既存 PR では明示された PR number、head / base repository、および渡された expected ref / SHA を検証する。task association の anchor として ref / SHA の少なくとも一方を要求し、helper は原則として双方を渡す。author の一致で task association を代替しない。
- `create --title "<TITLE>" --body-file <FILE> [--draft] [--base <BRANCH>]`、`update-title <PR_NUMBER> --title "<TITLE>"`、`update-body <PR_NUMBER> --body-file <FILE>`、`<ready-for-review|convert-to-draft|close|reopen> <PR_NUMBER>` を使用する。body 更新は stdin からも渡してよい。
- `--ref main` は信頼済み Workflow の指定であり、Task の expected head ref とは別概念とする。他の Workflow ref は拒否する。
- **Draftは、レビュー可能な成果物をまだ示せない作業段階、または具体的なレビュー対象を形成するための事前議論に使用する。** 実装前にPRを開いて方針を相談する場合も、レビュー可能な提案がまだなければDraftでよい。未決事項が存在すること自体はDraft維持の条件ではない。
- **初回のレビュー可能な成果物（実装、ドキュメント、設定、設計提案など）がPRのHEADへ反映され、担当AgentがReviewerによる評価を受けられると判断した段階で、ユーザーの追加指示を待たずにDraft PRを`ready-for-review`へ変更する。** 文書のみのPRなら、その文書案を公開した段階でReadyになり得る。Coordinator運用ではCoordinatorが条件を確認し、許可されたDeveloper BotのPR lifecycle経路で実施させる。
- Ready判定前には、対象成果物が公開済みであること、Scopeに必要な検証の結果と未検証事項を把握していること、レビューの目的・主要な論点が説明できることを確認する。未決事項そのものをレビューして判断する場合は、それをPR本文等に明示してReadyにしてよい。意味のあるレビューができないほど成果物や判断材料が不足している場合に限りDraftを維持する。Readyはレビュー開始可能の宣言であり、最終的な正しさ・承認・Merge可能の宣言ではない。
- **Ready後の通常のReview → 指摘対応 → 再Reviewや、レビューを通じた未決事項の議論は原則Readyのまま継続する。** 指摘・修正・議論が続くという理由だけでDraftへ戻さない。レビュー可能な状態を実質的に失った重大な方針変更・前提欠落などが生じた場合のみ`convert-to-draft`を検討し、理由を報告する。
- レビュー可能な成果物がまだなく事前議論を要する場合、またはレビュー開始を妨げる重大な不足・外部裁定待ちがある場合はDraftを維持し、理由を報告する。検証不可・Workflow失敗を成功と装わない。ユーザーが明示的にDraft維持を指定した場合はその指示を優先する。
- **Ready 化は Commit / Push の許可を代替しない。** PR ごとの明示的な Code Publication 許可を維持し、未公開の修正がある場合は Ready 化でその制約を迂回しない。Ready は Review を受けられる状態の宣言であり、APPROVE や Merge、最終採用判断を意味しない。Ready 化の結果と対象 HEAD SHA は最終報告に含める。
- `close` / `reopen` はユーザーの明示的な依頼、または task lifecycle 上明確な要求がある場合のみ使用し、推測で行わない。PR / branch の削除は行わず、merged PR の state 変更は拒否する。
- token 発行前に operation / non-secret input を検証する。installation token と private key は Actions 内だけで扱う。管理 token は `Pull requests: write` に加え、create の refs 参照には `Contents: read`、Ready / Draft には `Contents: write` をそれぞれの operation に限って要求する。他の管理操作には Contents 権限を付けない。いずれも既存 App permission 内に限定し、App permission 自体は追加しない。
- create 前の branch SHA の GET は、checkout 用の Actions job token の `Contents: read` をその GET に限って使用する。PR mutation は常に App token で行う。create API 自体にも refs を読む権限が必要なため、create 用 App token の Contents read は省略しない。
- merge、approve、request-changes、既存 PR の base 変更、generic mutation payload、arbitrary `gh api` は追加しない。review は既存 review Bot 経路が所有する。
- task association mismatch、dispatch / Workflow 失敗を個人 identity / 別 token で迂回しない。

## GitHub review operations

Pull request review を GitHub へ投稿・編集する場合は、Repository の `.github/workflows/cdx-review.yml` を使用し、`gachakra-cdx-review[bot]` identity から操作する。

**通常の対象PRレビュー依頼は、明示的に『投稿して』と追記されていなくても、検証結果をGitHubへ正式な Review として投稿する依頼・許可を含む。** 単独Reviewer・Coordinatorから委譲されたReviewerの双方に適用し、指摘なしでも投稿する。『チャットで相談のみ』『まだ投稿しない』等の明示指示はConsultation-onlyとして優先し、投稿しない。投稿不能の場合は理由と未投稿状態を報告し、他Identityで迂回しない。

**Security Audit / Security Review の例外:** Raw Audit Report、未修正の Security Finding・再現手順、非公開の保護設定・Credential 状態・残存 Risk は、通常の PR Review 投稿規則より優先して非公開の Session で報告する。GitHub の Private 状態だけを公開許可とみなさない。GitHub への記録は Owner が公開可能と判断した匿名化済みの結果・修正概要に限定する。

- Coding Agent / Codex は `CDX_REVIEW_PRIVILEGED_PRIVATE_KEY_V1` を直接扱わない。
- GitHub App private key を prompt、comment、log、artifact、repository file に出力しない。
- Review 作成時には対象 Pull Request number、Reviewer自身が検証した40桁のCommit SHA、review bodyを渡す。投稿時の最新HEADを暗黙にレビュー対象としない。
- Review workflow の作成 dispatch には `bash scripts/cdx-review.sh <PR_NUMBER> --reviewed-sha <REVIEWED_COMMIT_SHA> "<REVIEW_BODY>"` を使用する。HEADが進んだ場合も、検証済みSHAが現在のHEADの祖先ならInline Comment を含まない旧SHAへCOMMENT Reviewを投稿できる。後続変更は未レビューと明示し、履歴から外れたSHAは拒否する。履歴判定には250件上限のあるPRコミット一覧ではなく、read-only Contents tokenによるCompare APIを使用する。
- 既存 COMMENT review を編集する場合は `bash scripts/cdx-review.sh <PR_NUMBER> --review-id <REVIEW_ID> "<REVIEW_BODY>"` を使用する。
- 複数行の review body は stdin から helper へ渡してよい。
- Review 編集は `gachakra-cdx-review[bot]` が所有する review に限る。workflow は更新前に owner を検証し、他 identity の review は編集しない。
- helper が GitHub CLI の未認証・権限不足等で dispatch できない場合、別 identity で直接 review を投稿・編集して迂回しない。失敗理由を報告する。
### Review State と Inline Comment

通常の PR 全体のレビュー依頼は、Reviewer が独立評価に基づき正式な Review State を選択する許可を含む。実装担当・Coordinator による承認の代行、Ready 化・CI 成功からの自動承認、Scope 外の承認、Merge の委任は含まない。

| State | 使用条件 |
| --- | --- |
| `COMMENT` | 既定値。部分 Scope、途中評価、保留、旧 SHA の評価、全体の判断ができない場合。 |
| `APPROVE` | PR 全体を現行 Ready HEAD で独立検証し、技術的な必須修正がないと Reviewer が判断した場合。最終採用・Merge の許可ではない。 |
| `REQUEST_CHANGES` | PR 全体を現行 Ready HEAD で独立評価し、採用前に必須の修正が残る場合。 |

`APPROVE` / `REQUEST_CHANGES` は `--event` で明示する。両者は open / Ready / exact current HEAD と Base ref / Base SHA を投稿前に検証する。Reviewer は検証開始時の Base branch 名・その tip の完全 SHA・HEAD SHA を固定し、実際にその組合せを検証する。正式判定と非空 Inline Comment の作成には `--reviewed-base-ref` と `--reviewed-base-sha` の両方が必須。投稿時の Base で検証済み値を代用しない。本文のみの COMMENT は両引数を省略する。Auto-merge が設定された PR への APPROVE は拒否する。Owner は別途、Auto-merge、Merge Queue、Review-triggered 自動 Merge の設定・保護規則を確認し、意図しない採用を防ぐ。事前照合と API 投稿は原子的な操作ではないため、投稿後に実際の Review State・commit_id・投稿者・URL と最新 HEAD / Base ref / Base SHA を照合する。いずれかが変化した場合は新しい組合せを承認済みと扱わない。GitHub Review API の commit_id は HEAD に紐付くが Base の条件付き投稿はできないため、事前照合は原子的な保証ではない。Workflow は Merge、任意 API mutation、Repository Permission 追加を行わない。

**Technical Review State と Merge Gate は分離する。** Reviewer の `APPROVE` は Merge の必要条件でも十分条件でもなく、`REQUEST_CHANGES` も機械的な Merge 禁止条件としない。Branch Protection / Rulesets では Required Approvals（必要承認数）を必須にせず、Review State による Merge Gate を設けない。Auto-merge は無効とし、Review を契機とする自動 Merge や Merge Queue による自動採用を導入しない。必要な Status Checks・その他の Security / Quality Gate は別途の契約に従い維持する。Owner は独立 Review の結果と未解決指摘・残留リスクを確認して最終採用を判断する。これは独立 Review の省略や必須修正の無視を正当化するものではない。設定の変更・実効性の確認は Owner の責務であり、この文書の記載だけで GitHub 側の設定が変更済みとは扱わない。

行単位の具体的な指摘は、同じ正式な Review submission の Inline Comment としてまとめられる。旧 SHA に対する plain COMMENT は従来どおり祖先検証で許容するが、Inline Comment は open な現行 HEAD と検証済み Base ref / Base SHA の一致に限る。古い位置・無効な diff location のエラー時に別の位置へ自動変換したり、別 Identity で再投稿したりしない。必要なら Reviewer が明示的に再評価して plain COMMENT を選ぶ。

```bash
bash scripts/cdx-review.sh 42 --reviewed-sha "$REVIEWED_SHA" --reviewed-base-ref "$REVIEWED_BASE_REF" --reviewed-base-sha "$REVIEWED_BASE_SHA" --event REQUEST_CHANGES --comments-file review-comments.json < review.md
bash scripts/cdx-review.sh 42 --reviewed-sha "$REVIEWED_SHA" --reviewed-base-ref "$REVIEWED_BASE_REF" --reviewed-base-sha "$REVIEWED_BASE_SHA" --event APPROVE < review.md
```

`review-comments.json` は GitHub の native diff-line 座標を持つ JSON 配列（最大50件）。例:

```json
[
  {"path": "src/example.ts", "line": 7, "side": "RIGHT", "body": "Explain the required correction."},
  {"path": "src/example.ts", "start_line": 10, "start_side": "LEFT", "line": 12, "side": "LEFT", "body": "Review the removed lines."}
]
```

`path` は Repository 相対 Path、`line` は file line number（diff position ではない）、`side` は LEFT / RIGHT。行範囲は start_line / start_side の両方を指定し、同一 Side で start_line < line とする。本文は非空。Helper は許可 schema と重複 JSON key を検証し、Publication Guard は serialized dispatch と JSON を decode した Path / Body を検査する。Workflow は許可 schema を検証し、GitHub API の diff-location validation に従う。個別 Inline Thread の返信・解決・編集・削除は今回の対象外。既存 Review 本文編集は Bot が所有する COMMENT Review に限定し、正式な判断の変更は新規 Review とする。編集時は API の commit_id と整合する既存の生成済み Scope Metadata（Base 情報、後続変更未レビューの注記を含む）を保持する。旧本文で Scope が失われている場合は commit_id のみを復元し、元の範囲情報が不明であり編集が評価範囲を拡張しない旨を明記する。Conversation Comment は相談・設計議論・連絡用であり、通常の最終 PR Review の代替ではない。

Security Assessment の非公開報告の例外、切替完了までの Helper 停止、Role 別 Token / Environment と Owner の運用再開 Gate は `publication-security.md` の現行契約を維持する。投稿不能時は評価結果と未投稿を区別して報告し、別 Identity で代行しない。

### Coordinator から委譲された Reviewer の最終レビュー報告

通常の PR Review を **Coordinator から Reviewer Subagent に委譲した場合**の途中の往復とCoordinatorによる確認は以下に従う。単独Reviewerにも上記の通常PRレビュー投稿デフォルトを適用するが、途中の委譲内往復を機械的に投稿する規則ではない。

- 独立評価、Developer / Designer との必要な修正・再レビューの往復は原則として Agent Thread 内で行う。途中の各指摘・返答・修正経過を GitHub に機械的に投稿しない。
- 担当 Review Scope の検証と必要な往復が一区切りついたら、指摘がなかった場合も Reviewer が **`gachakra-cdx-review[bot]` 名義で Review を原則1回投稿**する。Coordinator や Developer の要約を Reviewer 本人の独立した最終評価に代えない。
- 報告には対象 PR / HEAD SHA、Review Scope、実施した検証、発見した問題とその解決状況、未検証事項・残留リスク、Scope に関する最終判断を含める。レビューしなかった他 Scope のマージ可否を代わりに判断しない。
- Blocker や外部判断待ちが残って終了・中断する場合は、その状態を明記した **保留報告**を残し、完了や承認を装わない。途中で即時対応が必要な重大問題は先に Coordinator へ共有し、ユーザーの明示指示や重要な意思決定のため必要な場合は例外的に GitHub で議論してよい。
- 最終投稿後に Review Scope に影響する実質的な HEAD 変更があった場合は、改めて必要な範囲を検証し、新しい HEAD の結果を明示して記録する。古い HEAD の結果を新しい HEAD の検証済み証拠として使わない。
- 投稿には既存の `scripts/cdx-review.sh` を用いる。通常レビュー依頼に含まれる投稿許可、Review State の選択条件、Bot Identity、Sandbox / Remote Write 禁止、認証失敗時の迂回禁止を維持する。Consultation-only では従来どおり投稿しない。
- Coordinator は報告が対象 PR に **実際に投稿され、対象 HEAD と Bot Identity が一致すること**を確認してから Architect / User に引き継ぐ。投稿できない場合はその制約を明示し、投稿済みとは扱わない。
