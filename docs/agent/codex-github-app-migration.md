# GitHub App / Bot の設定と段階的移行

## 目的と移行の前提

開発用 GitHub App \`gachakra-cdx-dev\` を \`gachakra-cdx-develop\` にリネームし、Designer 用 \`gachakra-cdx-design\` を追加します。Review Bot \`gachakra-cdx-review\` は既存のまま使用します。

GitHub 上の名前を揃える一方、**実装中の別 PR が既存 Bot 経路を利用できる状態**を維持するため、新旧 workflow / helper を一定期間併存させます。既存の GitHub App を作り直す必要はありません。

この文書は Repository 管理者の作業手順です。**PR #47 をマージする前に既存 App 名だけを先に変更しないでください。** 各 Bot の認証情報を Agent の Prompt や GitHub PR コメントへ貼り付けないでください。

## 1. Developer Bot を \`dev → develop\` に変更

### 準備：コード側の互換対応

PR #47 には、新しい \`.github/workflows/cdx-develop.yml\` / \`scripts/cdx-develop*.sh\` を追加し、既存の \`cdx-dev.yml\` / \`scripts/cdx-dev*.sh\` を保持します。移行中の workflow は App slug の新旧両方を認め、Actions の新しい設定名がなければ旧設定名を参照する構成です。

**推奨手順：**

1. この PR のレビューと CI を確認し、ユーザーがマージを決定してからマージする。
2. Repository の **Settings → Secrets and variables → Actions** で、現在と同じ Client ID を Variable \`CDX_DEVELOP_CLIENT_ID\` に登録する。
3. 同じ画面の Secret \`CDX_DEVELOP_PRIVATE_KEY\` に、既存 App の PEM 秘密鍵を登録する。**\`CDX_DEV_CLIENT_ID\` / \`CDX_DEV_PRIVATE_KEY\` は消さない。**
4. 個人 GitHub アカウントの **Settings → Developer settings → GitHub Apps → gachakra-cdx-dev → General** で、既存 App の名前を \`gachakra-cdx-develop\` に変更する。App の slug / Bot 名と Installation を確認する。
5. 明示的に許可されたテスト用 PR で、新しい \`scripts/cdx-develop.sh\` / \`scripts/cdx-develop-pr.sh\` / \`scripts/cdx-develop-comment.sh\` を実行し、Commit author と PR / Comment の投稿者が期待する Bot であることを確認する。
6. 進行中の PR の旧 \`scripts/cdx-dev*.sh\` 経路も実際に検証する。問題がなければ通常の新規作業を \`develop\` 側へ移す。
7. **すべての旧セッション・進行中 PR が切り替わった後**、別のレビュー可能な Cleanup PR で旧 workflow / helper / Actions 設定を削除する。

リネームそのものでは、同じ GitHub App の Client ID や既存 Private Key の再発行は原則不要です。ただし GitHub Actions の新しい Secret 名には値を登録し直します。

### 互換運用の注意

旧 helper に \`--ref\` で**移行前の古い workflow revision**を指定する場合、その revision には旧 slug しか認めない検証が残り得ます。これは新旧 workflow を \`main\` に用意するだけでは救えません。実行中の Job・古い branch の workflow revision を確認し、必要な操作を移行前に終了させるか、互換対応済み revision に切り替えてください。

また、旧 Bot で過去に投稿したコメントの編集は、GitHub 側で Rename 後に表示される actor identity と workflow の所有者検証に依存します。**既存コメントの編集まで一律に保証するものではありません**。動作確認の対象に含めてください。

## 2. Designer GitHub App の新規作成

既存 Dev / Review とは別に、\`gachakra-cdx-design\` GitHub App を作成します。

### GitHub App 作成画面

| 項目 | 設定 |
|---|---|
| GitHub App name | \`gachakra-cdx-design\` |
| Description | \`Codex bot for gachakra's UI/UX design, implementation, reviews, and pull request discussions.\` |
| Homepage URL | \`https://github.com/gachakra\` |
| Callback URL / OAuth / Device Flow | 利用しない |
| Webhook Active | OFF |
| Installable | Only on this account |
| Repository: Contents | Read & write（UI 修正の Commit / Push） |
| Repository: Pull requests | Read & write（PR・Review・通常コメント） |
| Repository: Metadata | Read-only（自動付与） |
| Issues / Workflows / Actions 等 | 今回の用途では原則 No access |
| Account / Organization permissions | 追加しない |

設定した後、App を \`gachakra\` に **Install** し、**Only select repositories** で \`nuxt-cq-usecase-to-ui-state-architecture\` のみ選択します。

### Repository Actions 設定

GitHub App の General 画面で Private Key（PEM）を生成し、Repository の **Settings → Secrets and variables → Actions** に登録します。

| 種別 | 名前 | 値 |
|---|---|---|
| Variable | \`CDX_DESIGN_CLIENT_ID\` | 新 GitHub App の Client ID |
| Secret | \`CDX_DESIGN_PRIVATE_KEY\` | 生成した PEM の内容 |

Private Key を Repository の通常ファイル・Prompt・PR コメントに保存しません。Designer にはその値を渡さず、Actions 内で Installation Token を発行します。

### 導入後の動作確認

1. workflow が利用可能になった後、\`cdx-design.yml\` の \`operation=verify-identity\` を実行して App slug と Repository access を検証する。
2. 明示的に許可されたテスト PR で \`scripts/cdx-design-review.sh\` から **COMMENT Review** を投稿する（APPROVE しない）。
3. \`scripts/cdx-design-comment.sh\` で通常コメントを投稿し、Design Bot 名義であることを確認する。
4. \`scripts/cdx-design.sh\` で小さな CSS / Vue Template 変更を投稿し、Commit author・PR・Branch / HEAD SHA の検証を確認する。
5. \`.github/\` や \`.codex/\` 等の保護対象ファイルが Design publication 経路から投稿できないことを確認する。

GitHub App 権限そのものは Repository 単位で付与されます。たとえば \`Pull requests: write\` は API 上の広い権限なので、**許可する Operation を workflow / helper 側で明示的に絞り込む**ことが必要です。Repository の保護ルールも併用します。

## 3. Codex のサブエージェント設定を確認する

Repository 内の project-scoped 定義：

\`\`\`text
.codex/
├── config.toml
└── agents/
    ├── developer.toml
    ├── reviewer.toml
    └── designer.toml
\`\`\`

実際に利用する Codex クライアントで Coordinator の新規 Session を開き、各専門 Agent を指名して Consultation-only の応答、独立したレビュー、GitHub Bot 投稿、Vue SFC の同時編集回避、Browser 検証を小さなタスクで試します。

**Agent 定義が読み込めることと、同じ Agent Thread が PR をまたいで使えることは別です。** 後者を確認できるまで、既存の独立チャットをフォールバックとして残します。

## 4. 切り戻しと完了条件

認証・Bot 名義・古い helper の運用に不具合が出た場合、別 Bot や個人アカウントで勝手に迂回せず、失敗内容を調査します。必要に応じて新経路の利用を止め、既存の安定した操作経路と互換性を確認してから再開します。

移行が完了したと判断するのは、(1) 新名称で Commit / PR / Comment が動く、(2) Design Bot の操作が正しい identity で動く、(3) 進行中 PR が壊れない、(4) Coordinator から役割別 Operation を実行できる、の各条件を実際に確認した後です。

関連文書：[Multi-Agent 運用](codex-orchestration.md) / [効果測定](codex-metrics.md)。
