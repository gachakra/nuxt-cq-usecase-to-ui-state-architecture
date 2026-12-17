# Independent Reviewer — Plan Detail Handoff checklist

固定 Source `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`、PR HEAD、Base ref / SHA を記録し、独立 Clone で比較。既存 Role と Publication Security を遵守し、Draft の plain COMMENT Review に Handoff 受入可 / 条件付き / 不可を明記する。

## 比較

- 元画面の一覧からの導線・直接アクセス・基本情報全項目・任意項目なし・長文・地域順・Highlight 順・日付と期間分類を、合成 Fixture / 隔離環境で確認する。東京の開始 / 終了日境界・帰着日未定の条件を実 Source と照合。
- 初回取得と手動 Refresh の差、遅延、既存内容の保持、Actions の有効 / 無効、Loading 範囲、成功後の復旧、失敗 / 404 / 形式不正 ID、Toast、再試行、Focus / Scroll / Keyboard を比較。初回 SSR で観測できない表示は未観測と明記。Visit / Place の取得は成功する状態に固定して本体を比較し、対象外の Command / Modal を混同しない。
- 元画面の Edit / Budget 導線の事実と Package の抽出範囲を区別し、未実装先の実装を要求しない。元画面の Visit を消す加工をしない。
- Desktop 1440×1000、Mobile 390×844、320px、必要なら短高。Typography、workspace、heading、長文・Highlight 折返し、2列 / 1列の日付、Actions、横 overflow、Accessibility、Reduced Motion。Shell / Toast の既存検証は関連差分に集中する。
- Package 単独閲覧、相対 Asset、表示 Fixture、第三者 License、Font fallback、静的例と実挙動の区別。内部設計・Source SHA / Repository URL・Agent 議論が移送側に混入していないこと。
- 未検証範囲、意図的差分、残存指摘を記録。P3 も報告し、修正後の固定 HEAD で必要な再確認を行う。

## 撮影

元画面 / 静的例の実 Browser 撮影。ja-JP / Asia/Tokyo / Light、DPR、Browser / OS / version、Font、Motion、capture 時刻、各対象 SHA、操作手順、PNG 寸法と Hash を記録する。元画面は加工せず、遅延・失敗の再現に実データを使用しない。

引渡し用 screenshots/ には静的例と中立な撮影条件のみ。元画面の証拠、Source SHA、比較記録は coordination/evidence/ に分離する。画像は Owner の個別公開承認がある場合のみ、現行 Publication Security に従って公開する。Reviewer 自身の Commit / Push や Role 権限拡大は禁止。未承認の場合はローカル保持し未公開と報告する。未撮影の画像や証拠を生成済みと扱わない。

最終的な Package 固定 SHA と Handoff 判定を報告する。Merge は行わない。
