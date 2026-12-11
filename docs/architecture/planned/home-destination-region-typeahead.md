# TOP Destination Region Search: Input直下の検索候補

> **Status: Historical proposal / #110 で採用・実装済み（2026-12-11 整理）。**
>
> 以下は導入前の提案。現行の [DestinationRegionPicker](../10-ui-composition-units.md#destinationregionpickerpr-110) と [Presentation State](../04-presentation-and-ui.md#travelplanstartform-と共有-statepr-110) を優先する。Home は共有 State を編集し Create 遷移時に URL query へ変換する。Create / Edit は Page-local Form。入力なしでも Focus による候補表示があるため、旧案の空欄時 Recommendation と現在の検索候補を混同しない。Recommendation の独立機能は未決。

## 提案当時の実装と期待するUIとの差

TOPの `app/ui/pages/index.vue` は `DestinationRegionPicker.vue` を表示する。

提案当時のPickerは `RegionOption.matching(search)` で**最初から画面に表示されている候補ボタン一覧を入力文字列に合わせて絞り込む**。9件という小規模な固定Regionの選択としては成立するが、ユーザーが想定する検索UIと異なる。

**期待するUIは、文字をInputへ入力した際に、そのInputの直下に検索文字列と一致するRegionの候補リストが現れ、リストから選択する形式（検索サジェスト / Typeahead）である。**

```text
[行き先の地域を検索              ]
             ↓ 入力:「かん」等
┌───────────────────────────────┐
│ 一致した検索候補                │
│  関西                          │
│  関東                          │
└───────────────────────────────┘

選択した地域
[関西 ×] [中国 ×]
```

図は概念図であり、実際の検索語の読み・表記揺れ・ローマ字対応を確約するものではない。

## 当時のUX方針

- **検索候補（Suggestion）** は入力中のQueryに対応した、入力欄**直下**の一時的な候補一覧。常時表示の地域Button一覧を絞り込むだけの見せ方は目標としない。
- 入力がない状態でも地域を見せたい場合、それは **おすすめ / 初期提案（Recommendation）** として検索候補と別の目的・表示として扱う。おすすめを表示するか、何件・どの順序にするかは未決。
- Regionは引き続き固定の全国9エリアで、複数選択可能。同じRegionを重複選択しない。選択済みRegionは独立したChip/List等として表示・解除できる。
- 当時の案：検索入力文字列は局所UI State。選択済みRegion IDをTOPのURL Queryへ保持し、Createへ引き継ぐ既存契約を維持する。Createの初期タイトル生成と、編集開始後の入力を上書きしない規則も維持する。**採用結果（#110）：Home URL との同期は採用しなかった。** Home は `useTravelPlanStartFormState` の共有 State を編集し、Create への遷移時だけ URL query へ変換する。Create は別の Page-local Form を初期化し、以後の編集を共有 State へ書き戻さない。[現行契約](../04-presentation-and-ui.md#travelplanstartform-と共有-statepr-110) を参照。
- 固定9Regionに対する前方／部分一致等のClient-side候補生成で足りる可能性が高く、**Typeaheadに変更するだけで新しいServer Search APIを要求しない**。将来のSpot検索・地域階層拡張は別の要件として検討する。

## 当時の実装前検討事項

1. 入力フォーカス・文字数・空欄時に候補Popupを開く条件、選択後に閉じる／次の複数選択に備えて開く条件。
2. 部分一致・読み仮名・表記揺れ・ローマ字等の対象範囲。入力に対応する候補が0件のときの表示。
3. 候補のKeyboard操作（矢印、Enter、Escape、Tab）、Pointer選択、Focus移動とBlur、外側クリック、IME変換確定。ARIAの `combobox` / `listbox` 等は実際の操作モデルに適合するよう検討する。
4. 候補ListをInput直下に表示する際のOverlay/配置、Viewport幅・Scroll・Mobile、ほかのButton/Linkとの重なり。
5. HomeとCreateで共通Pickerを利用しているため、**TOPだけを変更するか、Pickerを共通で改善するか**。Create Formへの影響を検証して決める。
6. SSR / Hydrationで候補Popupと選択表示が不一致にならないこと、URLの戻る・進むや連続選択で既存の復元動作を壊さないこと。

## 既存仕様との関係

[Japan Region / Spot / Destination初期仕様](japan-region-spot-destination-search.md) では、「9地域なので入力前から候補を表示して絞り込む」方式を当時の小さな初期実装として許容していた。

この記録は、その**初期UI表現をユーザー期待のTypeaheadへ改めたい**という当時の方針である。Region / DestinationのDomain Contractや既存保存形式は変更しない。正式な[Presentation and UI](../04-presentation-and-ui.md)や実装済みのPickerと混同しない。
