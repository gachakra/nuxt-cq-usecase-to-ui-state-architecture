# Plan List UI Reference — 独立Reviewer確認項目

本Checklistは、別実装に渡す製品UI資料の忠実性・完結性を確認するためのもの。Architectureの移植やReact側設計の是非は評価しない。対象の固定Commit SHAと元実装の固定SHAをレビュー記録に明記する。

## 参照元と対応

- [ ] 元実装の固定SHA、対象画面、共通Layout、関連Component、Styles、Assetsが `source-record.md` に対応付いている。
- [ ] HTMLと元のDOMを比較し、Header/Nav、Page Header、Actions、Error/Empty/List/Card/Footerの構造とSemantic HTMLが保たれている。
- [ ] テキストと表記（見出し、Status、日付、地域名、Error、Empty等）が実装と一致する。意図的除外は独立に記録されている。
- [ ] Vue/Nuxt特有の記法・属性・Import、CQ/Architecture内部記述、元Repositoryへの参照が `package/` に残っていない。

## Style / Assets / Browser

- [ ] 元のCSSの該当規則（token/font/layout/gap/radius/border/hover/focus/disabled/media query）を失わず移植している。
- [ ] Scope変換やSelector変更の理由が記録され、見た目を意図せず変えていない。
- [ ] SVG・画像の原本とコピーのByte一致を確認した。
- [ ] 通常のCard、割当画像を持つVisit、後続Visitへの画像探索、Fallbackの各パターンを確認した。
- [ ] Desktop / Mobileの実ブラウザスクリーンショットを検証し、Viewport、ブラウザ、Fixture、元実装/静的参照の区別を記録している。撮影できなければ未検証とする。
- [ ] 長文・多数件・狭幅・Focus/Keyboardについて必要な表示・操作が確認されている。

## Behavior

- [ ] 取得成功時は取得結果順を確認し、Cardの表示内容とStatusが一致する。
- [ ] 初回Loading、再取得Pending、成功0件のEmpty、失敗時Error、Refresh/Retry、Toast/Overlayを実挙動で照合した。
- [ ] Query等の内部State名称ではなく、ユーザー視点の表示条件・操作可能性が記述されている。
- [ ] 新規作成、カード詳細、HeaderのNavは正しい遷移目的・Link semanticsを保つ。静的HTMLが動作実装だと誤認させない。
- [ ] Error状態で以前のDataが表示され得るか等、未確定のケースを実装未確認のまま断定していない。
- [ ] Keyboard、Focus、Accessible label、Loading中のDisabled/BUSY等を確認した。

## Handoff gate

- [ ] `package/` と独立した中立のhandoffだけで、参照元を参照せず画面実装に着手できる。
- [ ] `coordination/` の内部の来歴、議論、Agent/Source情報が引き渡し対象から除外されている。
- [ ] 不足資料、未撮影状態、未解決の差分が明示され、未完了を完成と扱っていない。
- [ ] レビュー指摘の修正と再確認をPR上に残した。Reviewerはマージしない。
