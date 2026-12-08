# Michi — 旅行プランを作成 UI Reference

旅行プラン本体（訪問予定・予算を除く）の静的な製品UI資料。新規設計案ではない。HTML/CSSは表示・操作の参照であり、実際のフォーム送信、候補検索、保存、画面遷移、通知タイマー、Focus制御を実行しない。ボタン・リンク・入力値は各状態の外観例で、実行可能なアプリではない。保存ボタンは静的表示で誤送信しないよう type=button としている。実製品では behavior.md に従って実際の submit 操作を構成する。

## 状態

- [直接アクセス・初期状態](index.html)
- [行き先引継ぎ・初期タイトル](states/prefilled.html)
- [有効・帰着日あり](states/valid.html)
- [有効・帰着日未定](states/open-ended.html)
- [地域検索候補・選択済み除外](states/suggestions.html)
- [地域検索候補なし](states/no-match.html)
- [全地域選択・候補なし](states/all-selected.html)
- [空のハイライトで作成不可](states/invalid-highlight.html)
- [作成中・全画面抑止](states/saving.html)
- [作成失敗・入力保持と再送可](states/failure.html)
- [成功通知のみ・遷移先は対象外](states/success-feedback.html)

[表示・操作仕様](behavior.md) / [地域の表示用データ](fixtures/regions.json) / [状態別表示データ](fixtures/scenarios.json)。

各HTMLをブラウザで開く。外部Font（DM Sans、Noto Serif JP）はネットワークに依存し、取得できない場合はFallback。削除アイコンは同梱の assets/x.svg と同じ形状を HTML 内の SVG として描画する。ローカルファイルから直接閲覧する場合も外部 SVG の CSS mask 読み込みに依存しない。外部画像・実データ・API接続を必要としない。Header/Footerは既存のMichi #nextブランド表記を使用。Header高さのCSS値は静的見本の概算で、実製品では実寸に追従する。成功通知例は通知単体の外観であり、未実装の遷移先を定義しない。保存中のdialogは静的な全画面ベールの見本であってModalの動作検証ではない。

## 検証状態

初版はソースから抽出したHTML/CSS/仕様。実ブラウザ撮影・元画面との比較・独立受入判定は未完了。撮影と条件は screenshots/ に追加される。既存の表示参照と今回新たに確認すべき状態を区別すること。

## 権利

本資料はOwnerが同一研究Projectの製品UI参照として使用するためのもの。一般への追加の再利用・再配布許諾ではない。第三者由来のアイコン・Spinner・通知外観のライセンス表示は [licenses/](licenses/) を参照。外部Fontは再配布していない。
