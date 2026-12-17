# Plan Create UI Reference — 抽出Task

固定参照元: `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`。現行mainから分岐する専用Draft PR。Application、Agent規則、他のReference、Ne repositoryは変更しない。mainへMergeしない。受入後の移送・CloseはOwner/Principal Architectと調整。

- package/: 引渡し用の静的HTML/CSS/Fixture/挙動/必要Asset/License/撮影結果。
- coordination/: 元コード対応、抽出差分、独立検証・修正・受入記録。移送しない。
- Plan本体6項目のみ。Visit/場所取得依存/予算を除き、既存UIを再設計しない。
- 現行Application Shell、Command全画面Loading、Toastを優先。過去Referenceの再利用は差分を確認する。
- 固定Package HEADで独立Reviewerへ依頼。Draft維持の明示指示によりplain COMMENT Reviewを使用し、Handoff受入可否を本文で示す。
- Reviewerは独立Cloneで実ブラウザ撮影・比較を行う。RoleのRead-only境界は維持。画像の公開は現行Publication Securityの対象で、Reviewer自身のCommit/Pushや別Role権限の流用は行わない。画像の画素・Metadata・由来・SHA-256をOwnerが確認し、許可された公開手段を個別決定する。docs配下のPNGを既存の画像allowlist対象と仮定しない。拒否や未承認時はローカル成果を維持し非公開報告する。
- 未撮影・未検証・未受入を成功と扱わない。公開用記録に個人環境絶対Path、Session ID、Rawログ、認証情報、非公開Security Assessmentを含めない。
