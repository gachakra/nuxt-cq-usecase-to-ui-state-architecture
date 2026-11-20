# Home「旅のつづき」UI Reference — 独立Reviewer確認Checklist

> 参照Packageのレビュー用。元実装固定SHA・Package対象SHAを毎回確認し、**製品の視覚・操作の忠実性のみ**を判断する。内部Architectureの移植と実装先の設計は評価対象外。

## 1. 元画面・抽出範囲

- [ ] 元実装の固定SHA、元Page・Header/Layout・Card・Styles・Imagesの対応が`source-record.md`にある。
- [ ] 「旅のつづき」の見出し・Card・導線・主要な余白が元画面と一致する。
- [ ] 「新しい旅をはじめる」Region Picker / Createの操作を新規対象に含めていない。
- [ ] Heroの製品向け表現を含める場合は元の配置・文言と整合し、アーキテクチャ紹介文を製品向けコピーへ勝手に書換えない。
- [ ] Nuxt / Vue用Directive、Source Path、CQ/Architecture解説、元Repository/PR/Agent議論、内部State/API名を`package/`へ混入させていない。

## 2. Preview表示ルール

- [ ] 「日本時間の今日」基準で終了済みを除外している。
- [ ] 旅行中（開始日 <= 今日 <= 終了日）を終了日昇順で先に、出発前の旅行を取得結果順で後に並べ、合計最大3件。
- [ ] 同順位は取得元順。全Plan一覧の表示順とHomeのPreview選別を混同しない。
- [ ] Fixtureに使用した基準日と期待プランが明記され、日付が変わってもテストを再現できる。
- [ ] CardのTitle/Status/期間/地域/画像/詳細Link、見出し階層、カード全域のLink挙動を確認する。
- [ ] 全Plan0件と対象0件の異なるメッセージを確認する。

## 3. 状態と操作

- [ ] Loadingはセクション内の「旅行プランを読み込み中…」であり、Plan Listの全画面Overlayを流用した見た目に置換していない。
- [ ] 取得失敗のInline Alert / 「再試行」Button / 必要なToastとFocusを、実ブラウザで確認し、分かる範囲で説明している。
- [ ] 「すべてのプランを見る」の表示・Link先と、取得失敗時等に維持される利用可能な操作を確認した。
- [ ] 初回SSR・Hydration・SPA遷移の表示差、再試行後の回復、Error/Empty/Loadingの切替を実測した。静的HTMLのみで実動作を検証済みと扱わない。
- [ ] Keyboard操作、Focusの視認性、aria-label / aria-busy / role、狭幅・長文・多地域を確認する。

## 4. Visual / Assets / Evidence

- [ ] 元のColor/Font/Layout/Spacing/Radius/Border/画像/Responsive規則を確認し、静的HTML/CSSの意図的差分を記録した。
- [ ] 既存Plan List参照Packageと共通Card/Headerの視覚表現を照合し、Home固有の見出し階層・余白を維持する。
- [ ] コピーしたSVG/Assetはバイト一致。関連するライセンス表示が必要なら添付する。
- [ ] Desktop/Mobileの**実ブラウザ撮影**を行い、Viewport、ブラウザ、Fixture、日時、元画面と静的参照の区別を記録した。
- [ ] 未撮影・未検証を完了と記していない。大きな見た目差は修正対象、許容可能な微小描画差は根拠とともに明記している。

## 5. Handoff Gate

- [ ] `package/`単独で画面の見た目・主要状態・選別条件・操作を理解できる。
- [ ] `coordination/`およびNuxt実装・Architecture・元のレビューURL等を引き渡さない。
- [ ] 固定SHAごとのレビュー指摘・解消・残差がPR記録にあり、Reviewerが**Handoff受入可否**を明示した。
- [ ] ReviewerはNuxt側PRをMerge/Ready化せず、実装先の内部設計を指示していない。
