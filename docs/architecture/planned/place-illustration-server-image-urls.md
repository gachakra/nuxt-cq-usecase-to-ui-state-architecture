# Place Illustration と Plan Cover の Server-owned Image URL

> **Status: Planned / ユーザーの変更方針を記録。未実装。**
>
> 現行の UI-owned `PlaceIllustration` / Plan Card と正式 Architecture Specification を、この文書の追加だけで変更したものとは扱わない。次の具体的な Server / HTTP / UI Slice で契約を確定し、実装とテスト、および正式仕様を一緒に更新する。

## 背景と変更意図

現在の `app/ui/assets/illustrations/PlaceIllustration.ts` は、固定 Seed の Place ID と同梱 SVG の対応表を Client 側に持つ。`app/ui/pages/places/index.vue` は Place ID から画像を選び、`app/ui/components/TravelPlanListCard.vue` は Plan の Visit を順に走査して最初の割当画像を表紙として選択する。

これは初期の表示サンプルとして成立しているが、実アプリでは **Place と Illustration の対応・Plan Cover の選択を Server 側で決め、取得 API の Response に表示可能な画像 URL を含める**方向へ改める。Client に全 Place の画像対応 Map と表紙選択ロジックを重複保持させない。

**画像ファイルは引き続き `app/ui/assets/illustrations/` 等の `assets` 管理でよい。画像保存場所を `public/` に移すことを今回の前提としない。** ただし、ビルド後の公開 URL の解決方法は後述のとおり要検証。

## 責務の分離

| 責務 | 次に目指す所有 |
| --- | --- |
| Place ID にどの Illustration を割り当てるか | Server-side の Place / Asset 管理用データまたは設定 |
| Plan の Visit 順からどの画像をCoverとして採るか | Server-side の Plan 一覧等の取得Projection |
| 割当済み画像なしのFallback | Server-side Projectionで決定し、表示用URLを返す |
| Place / Plan 取得結果の検証・変換 | Client Context Infrastructure / HTTP Schema / Mapper（実際の契約に合わせる） |
| 表示 | UIは取得結果の画像URLを `img src` 等へ渡すだけ |

既存の「Visit の登録順で、Illustrationを持つ最初のSpotを採用。なければ共通の風景を使う」という**ユーザーに見える表示ルール**は維持する方向。画像の割当自体をPlanのDomain Invariantとしたり、すべてのPlanへCoverを永続保存したりする必要はない。

## HTTP Response の方向性

- Place List / Place Find 等の表示用取得Responseでは、そのPlaceの画像を描画できる URL を返す。
- Plan List / Home Preview の表示用取得Responseでは、Serverが選んだ **Cover画像のURL** を返す。ClientはVisit配列とPlace対応Mapから表紙を再計算しない。
- 例えば `illustration_url` / `cover_image_url` といった **表示用のURL文字列**が候補。正確なfield名、nullability、内部・外部URLの扱いはEndpointごとのSchema設計で確定する。識別子だけ返してClientが静的MapでURLへ変換する案ではない。
- Server所有の対応表はDB保存・Server側設定・Asset登録台帳のいずれでもよい。**Serverが決める**ことと**DBに必ず保存する**ことは別の判断。
- 現状の固定 Seed ID に紐づく対応を、Placeの表示名（変更される可能性がある文字列）で照合する方式へ退行させない。

## `assets` とServerが返すURLの整合性

Nuxt/Viteの `assets/` 内のファイルはビルド時に出力名・パスが変わり得る。Serverが有効な公開URLを返すには、次の技術境界を実装時に実証する。

1. **Source asset → 配信可能なURL** の対応をどう構築するか（BundlerのAsset参照、Manifest、Build時の生成物、配信設定等を比較）。`assets/` に置いたSource PathをそのままBrowser URLとして返してはいけない。
2. Server/NitroでURLを生成しても、Clientの初回SSR、Hydration、SPA遷移、Production Build、`app.baseURL` やCDN等の配信条件で同一Assetを取得できるか。
3. Server-only実装がClientのUI module / Asset Mapへ逆依存しないか。画像の管理元がどこにあっても、Server APIが返すURLを境界契約とする。
4. 未割当・削除済み・Asset欠損時のFallback、キャッシュ、Errorを確認する。追加の画像取得APIやDBテーブルを根拠なく必須化しない。

## 実装時の確認・更新対象

- ServerのPlace / Plan表示用Projection、固定Seed／Asset割当、HTTP Response Schema。
- Client Infrastructure側のZod Schema / Mapper と、それらから作る表示値。
- `PlaceIllustration.ts`、`TravelPlanListCard.vue`、Place List UIのClient-side Map / Cover探索の解消。
- Place List / Plan List / Home、既存Visit順・Fallback・同一画像を複数Spotで使うケースのTests。
- 現行の [Presentation and UI](../04-presentation-and-ui.md)、[Transport](../05-transport-and-api-boundary.md)、[Japan Region / Spot / Destination](japan-region-spot-destination-search.md) に記載された**UI側で画像割当を所有し、DTOに持たせない**旧契約を、実装と同時に明示的に改訂する。

この文書は独立した変更候補の記録であり、現行Server/APIが既に画像URLを返しているとは主張しない。
