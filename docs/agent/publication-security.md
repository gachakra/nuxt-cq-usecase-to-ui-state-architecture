# Publication Security

## 責務と適用範囲

Role 別 Bot Helper による GitHub Publication の機密情報保護、送信対象の固定、特権実行の境界を定義する。Application Architecture、Task / PR の操作許可、Commit Attribution の契約は変更しない。既存の Coordinator 委譲の範囲内では通常操作の追加承認は不要。独立 Agent の既存許可条件は維持する。

以下は本変更が提供する実装契約であり、Repository 設定や実 Credential 移行が完了したという報告ではない。Private / GitHub Free の間は新しい特権 Workflow を実行不可とする。

## Local Publication

- 共有 Working Tree では `--path <repo-relative-path>` を必要なだけ指定する。Directory は subtree を含むため、他者の変更も含む場合は狭い File 単位で指定する。Rename は旧 Path と新 Path の両方を含める。同じ File 内の変更を自動分離しない。
- 専用 Task Working Tree で全変更が Task に属すると確認できる場合だけ `--all-changes` を使用する。両指定は排他的。通常の Patch Publication で省略不可。解決済み main merge は `--merge-main-sha` による既存の complete-tree operation とし、path 指定は不可。
- Temporary Git Index は captured source SHA を基準とする。実 Index は変更しない。Frozen Tree と raw Patch が一致することを確認し、検査済み bytes から gzip と SHA-256 を作る。
- 全9送信 Helper は Guard の成功を要求する。Git origin が許可された Nu / Ne Repository の単一の canonical GitHub URL であることを確認し、Blob upload と dispatch の宛先を明示する。別 Repository を操作するときは、その Repository の許可済み Checkout を使用する。
- 最終 dispatch の入力は JSON 標準入力で渡す。Patch の Inline / Blob route は維持し、Inline の最大55,000 Base64文字と全体60,000 UTF-8 bytesの安全上限を使用する。Blob を含む送信自体が GitHub write である。不要 Blob の削除・保存期間は保証しない。
- Helper の成功は dispatch の受理であり、Operation 成功ではない。Run conclusion と対象 Remote HEAD / PR / Comment / Review の結果を確認する。失敗した場合は別 identity、直接 API、旧 Workflow で迂回しない。

例（許可済み Task のみ）:

```bash
bash scripts/cdx-develop.sh feature/example "feat: update example" \
  --path app/example.vue
bash scripts/cdx-design.sh feature/design-example "style: update layout" \
  --path app/example.vue
```

## Guard の検査と限界

`scripts/security/check-publication.py` は Gitleaks 8.30.1 を要求し、合成データによる検出・正常入力の自己診断を行う。明示 Policy を使用し、検出結果や Scanner の生 diagnostics を出力しない。Scanner 不在、異常終了、Version 不一致、検査不能は fail closed。raw Patch（削除行・context も含む）、変更 Path、対象 Blob、Commit / PR / Comment / Review Metadata を検査する。

具体的な Home Directory Path と文脈付き Session UUID も拒否する。通常の Domain UUID や Commit SHA を一律拒否しない。Credential-bearing path、非通常 Git Object、サイズ上限超過等は停止する。検査の成功は全種類の機密情報が存在しないことの証明ではない。

Text / SVG は通常検査対象。Opaque Binary は原則停止する。必要な画像に限り Owner が内容・画素・Metadata・由来を非公開環境で確認し、`scripts/security/reviewed-binary-assets.json` に Repository 相対 Path と exact SHA-256 を登録できる。対象は app / src / public 配下の許容画像拡張子で、通常 File Mode のみ。旧 Blob も検査対象のため削除・Rename で承認が必要な場合がある。拡張子や Digest の一致は内容の安全性を証明しない。Agent は Policy を自分で緩めない。未知の Binary、False Positive、検査不能時は値を再掲せず Owner に報告する。

Guard は local defense in depth であり、同じ OS 権限を持つ主体が改変した Helper、Policy、Git 設定、実行ファイル、直接 API に対する強制的な隔離ではない。秘密値の参照や収集を行う権限を追加しない。History / PR / Actions Log の過去の露出は別途 Audit が必要。

## Trusted Workflow

特権 Job は許可された Repository ID / Owner ID、public visibility、保護済み main、正規 Workflow ref、Owner の actor ID / name、triggering actor、初回 Run、許可された operation を条件とする。Role 別 Environment は main のみ許容する設定を Owner が検証する。Feature Branch を実行元とする特権 dispatch は拒否。Feature Branch への公開は従来どおり。通常 PR CI は App Credential を使わない。

外部 Action は full commit SHA 固定。App Token は current Repository に限定し、Operation ごとの必要な Contents / Pull requests scope を要求する。Workflow / Issues write は要求しない。管理用 Helper の checkout は信頼済み workflow SHA を用いる。Patch は Event File から復元し、16 MiB 上限と SHA-256 を照合する。SHA は整合性検査であって Guard 実行の証明ではない。

Protected Infrastructure の変更を両 Role で制限する。対象は Workflow 内の実装を正とし、.github、.codex、Root AGENTS.md、docs/agent、CDX Helper / Security Policy / 関連 fixture・test を含む。Designer の scripts 全体の制限を維持する。Rename の両側、削除、取得失敗を検査し、明示 main merge のときだけ最新 main 由来で同一内容・mode・存在状態の継承を許容する。GitHub の Designer update-branch は既存の限定 operation として維持する。

Action Log へ Patch や free-text input を直接展開せず、実行時に Event File を読む。生の API / Git diagnostics の出力を抑える。GitHub が保持する Event、正規の Commit / PR / Review、既存 Log や Blob の消去を意味しない。過去 Run の rerun は新契約で拒否するが、未改修の過去 Workflow には遡及しない。

## Owner の切替 Gate

1. Nu / Ne の変更を独立 Review と Audit にかけ、Attribution の Stacked PR との統合を検証する。両 Repository と同一 App の他 Installation への影響を確認し、現行運用の停止期間を合意する。
2. 新契約への切替前に旧特権 Workflow の実行を停止し、実行中・Queued Run を解消する。旧 Repository-level Key Secret を除去し、旧 Key の失効・必要な rotation と既発行 Token の有効期間を確認する。旧 revision から新しい Secret を取得できないことを確認する。App の Workflows write を撤去し、他の不要 Permission の削除は実操作の必要性を確認して決める。
3. Public 化前に旧履歴・PR・Actions・Artifact 等を独立 Audit する。公開判断は Owner のみ。Free の Private Repository では保護設定の実効性を仮定しない。新しい特権 Credential を置かず公開へ移行し、main の更新を Owner に限定する保護、PR・削除・force push の制限、各 Environment の main-only branch policy を実際に確認する。保護設定の存在だけで十分とはしない。
4. 確認後にのみ Role 専用 Environment に新 Key を登録する。旧 Repository-level Secret は再作成しない。Client ID は既存 Role 別 Variable。Environment は cdx-develop-privileged / cdx-design-privileged / cdx-review-privileged、Secret はそれぞれ CDX_DEVELOP_PRIVILEGED_PRIVATE_KEY_V1 / CDX_DESIGN_PRIVILEGED_PRIVATE_KEY_V1 / CDX_REVIEW_PRIVILEGED_PRIVATE_KEY_V1。
5. 明示許可された fixture で正当な main dispatch と各 Operation、拒否ケース、ログ、実 Token scope を確認する。再実行は旧 Run の rerun でなく、重複 Operation の状態を確認して最新 main から新規 dispatch。Failure 時に旧 Key を復活させない。

## 検証の分担

通常 CI は合成 Scanner / Git fixtures を使用し、実 Scanner の検出精度、実 Permission、Environment enforcement を証明しない。Owner の Mac / Codex で `python3 scripts/security/check-publication.py --self-test` と合成データを用いた回帰検証を行う。実 Credential、個人 Path、Session の実値を Test fixture にしない。Independent Reviewer は実装・既存契約・統合を検証し、Independent Auditor は Guard の迂回、過去の露出、設定境界、公開可否に関わる残存 Risk を検証する。結果は対象 SHA と実施環境を区別して記録し、未検証を成功と扱わない。
