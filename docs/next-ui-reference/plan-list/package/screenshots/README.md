# スクリーンショットの取得状況

このディレクトリは**実ブラウザで撮影した画像**専用。画像の生成・推測・擬似スクリーンショットで代用しない。

**現時点ではDesktop/Mobile画像は未登録。UI参照パッケージのVisual受入条件は未完了。**

撮影担当は、実際にブラウザで静的 `index.html` と必要なState HTMLを描画し、Desktop / MobileのViewport・ブラウザ・Fixture・Source（静的HTMLなのか元アプリ実画面なのか）を記録する。静的HTMLと元アプリとの比較検証は別工程として扱う。外部Fontが使えない場合はFallbackであることを記録する。

推奨撮影条件：Desktop幅1365px前後、Mobile幅390px前後、必要なら320pxのOverflow確認。具体的なViewportは実測値を記載する。

画像を置く例: `desktop.png`、`mobile.png`、`empty.png`、`error.png`。存在しない画像はREADMEやPRで存在すると宣言しない。
