# Frontend Formatting — Vue Template / TypeScript / JavaScript と IntelliJ EditorConfig

> **Status: Planned / Verification required。** **対象は Vue Template と TypeScript / JavaScript の両方**。ただしユーザーの優先度は Template が先であり、作業順を段階化する。ここでの設定候補は最終確定ではなく、IntelliJ の Reformat / 他ツールの CLI 出力を確認してから採用する。この調査コミットでは Source Code と Runtime contract を変更しない。

## 1. 目的・対象と優先順位

対象は **Vue SFC の `<template>` と `<script setup lang="ts">`、通常の `.ts` / `.js` とその関連拡張子**。将来的に両方の書式を統一する。Nuxt 4 / Vue 3 の `<template>` 内では複数属性が1行に密集しているため、**作業の最優先は Template 属性改行**だが、TS/JS を調査・適用対象から外す意味ではない。

全般の方針は **通常の階層インデントを4スペース**にすること。その上で **TypeScript / JavaScript のメソッドチェーン継続行だけ元の式から2スペース**という好みを Formatter がどこまで再現できるか、別途検証する。既存の import 順序、semicolons、quotes などの無関係な変更はこの目的に混ぜない。

- ネストは Space / 4-space を基本とする。単純な1属性タグは短いままでよい。
- 複数属性、特に `v-if`, `v-else-if`, `v-for`, `:key`, `v-model`, `@click` / `@submit` 等を持つ複雑なタグでは、属性ごとに視線を追える改行を優先する。
- 属性の**並び替え**と**改行**は別の操作。Formatter の都合で directive / binding / handler を無闇に並び替えない。
- **Phase 1（Template）** では `script setup` や TS/JS のコードスタイル変更を混ぜない。**Phase 2（TS/JS）** で4-space とチェーン例外の実現性を検証して適用する。CSS 並び替え、Architecture や State Semantics は両 Phase とも対象外。

### 視覚設計上の動機（検証前の方向性）

今回の **4-space + 適度な改行** は、フロントエンドで広く使われるスタイルへ合わせるためではなく、**人がコードの構造・意味・境界を素早く判別できるレイアウト**を探すための候補である。

- **Indent = visual hierarchy**：親子のブロックや同じ階層の行を、左端の位置と余白で見分けやすくする。通常の階層では 4 spaces を第一候補にする。
- **Line break = semantic grouping**：一行に多くの意味が密集し、横へ視線を大きく動かさなければ追えない状態を避ける。Vue の条件・繰り返し・Binding・Event、TS/JS の長い引数・Object 項目などは、意味のまとまりに沿った改行を検討する。
- **Line length = scanning cost**：長い一行を維持するためだけにインデントを狭くしない。反対に、関係の強い短い式まで無条件に一行ずつ分割しない。80〜100文字程度は比較の出発点にできるが、厳密な最終上限を先に決めるわけではない。
- **Whitespace = balance**：インデントを大きくするほど常に優れているわけではない。ブロックの階層表示と、同じ式の続きであるチェーン表示は別の視覚的役割を持つため、同じ幅で統一する必要があるか検証する。

これらは本 Repository での **Design Hypothesis / Preference** であり、4 spaces が一般に 2 spaces より実証的に優れていると主張するものではない。Formatter の実出力と実際のコードを比較し、読みやすさの評価によって採用・調整・撤回できる。

### 代表例

Before:

```vue
<div v-if="placeListQuery.isError.value" class="message message--error" role="alert">
  ...
</div>
```

After:

```vue
<div
    v-if="placeListQuery.isError.value"
    class="message message--error"
    role="alert"
>
    ...
</div>
```

単純な `<p class="kicker">PLAN YOUR JOURNEY</p>` はそのままでよい。長くて複数の条件を持つ `<TravelPlanVisitInput ... />` のような Component は属性改行し、閉じの `/>` の位置も一定にする。

## 2. IntelliJ の EditorConfig 拡張：公式で確認できた事項

IntelliJ IDEA の EditorConfig プラグインは、標準の `indent_style` / `indent_size` 等に加え、独自のプロパティをサポートする。公式説明によるカテゴリは以下。

| カテゴリ | 例 | 注意 |
| --- | --- | --- |
| EditorConfig 標準 | `indent_style = space`, `indent_size = 4`, `tab_width = 4` | 多くの Editor で共有しやすい |
| JetBrains 汎用 | `ij_continuation_indent_size`, `ij_wrap_on_typing`, `ij_visual_guides` | IntelliJ / 対応 JetBrains IDE の制御 |
| JetBrains common | `ij_any_brace_style` など | 対応言語により効果が異なる |
| JetBrains 言語固有 | `ij_html_...`, `ij_typescript_...` など | 一般・共通設定より言語固有設定が優先。実際の Lang ID / Key は Export で確認 |

IDE は `.editorconfig` をコードスタイル Scheme に重ねる。未指定項目は IDE 側 Code Style から決まるので、**数項目だけ書いても全フォーマット結果が完全に再現されるとは限らない**。IDE バージョン差も検証範囲に含める。

- [JetBrains 公式：EditorConfig](https://www.jetbrains.com/help/idea/editorconfig.html)
- [JetBrains 公式：Vue Template Code Style](https://www.jetbrains.com/help/idea/code-style-vue.html)
- [JetBrains 公式：HTML Code Style](https://www.jetbrains.com/help/idea/settings-code-style-html.html)

### HTML の属性処理に関連するキー（候補・効果は検証）

JetBrains Code Style に HTML **Wrap attributes / Align attributes / Keep line breaks** が存在する。公開された EditorConfig Export の例には次のキーが見られる。

```ini
# 以下は調査対象のキー名。値・.vue における挙動を未検証のまま採用しない。
ij_html_attribute_wrap
ij_html_align_attributes
ij_html_keep_line_breaks
ij_html_new_line_before_first_attribute
ij_html_new_line_after_last_attribute
```

公開 Export で確認できる実値の一例は `ij_html_attribute_wrap = normal`。JetBrains HTML Code Style GUI は **Do not wrap / Wrap if long / Chop down if long / Wrap always** を説明するが、各 GUI 値と Export 列挙値の正確な対応は対象 IDE で確認する。ただし**`[*.vue]` に HTML 用のキーを書けば同じ表示になるとは確定していない**。Vue SFC は IntelliJ の **Editor > Code Style > Vue Template** の設定を持ち、ファイルのトップレベルタグにおける indent / block language への委譲も関与する。

特に次の差異を検証する：

1. `Editor > Code Style > Vue Template` の **Specific to language in the block** と **Same in the whole file** で、Template の HTML 属性改行にどちらの Code Style が適用されるか。
2. Export される `ij_...` キー名と可能な値、`[*.vue]` / `[*.html]` での効き方。
3. `ij_html_attribute_wrap` と `ij_html_new_line_before_first_attribute` / `ij_html_new_line_after_last_attribute`、`ij_html_align_attributes` の組合せ。閉じ `>` / `/>` の位置と既存の複数行を保持する挙動。
4. `ij_continuation_indent_size` は **全般の継続インデント**であり、TS の **method chain 限定で2 spaces** を保証しない。必要なら `ij_typescript_...` の実 Export とコードスタイル項目で個別に検証する。Template の整形とは別タスクとして扱う。
5. HTML の Code Style と Vue Template の Code Style の差、および IntelliJ IDEA のバージョン差をスクリーンショットや Format before/after で確かめる。

上記 HTML の Key は [公開 EditorConfig の実例（Android Studio / IntelliJ 系ツールの公開設定）](https://android.googlesource.com/platform/tools/adt/idea/+/refs/heads/mirror-goog-studio-main/.editorconfig) と [JetBrains 公式 HTML Code Style](https://www.jetbrains.com/help/idea/settings-code-style-html.html) を基に選んだ**検証候補**であり、この Repository の `.vue` への効果を確認したという意味ではない。

### 確認できた設定名と、なお未確認の効果

公式 JetBrains EditorConfig 説明は `ij_` / `ij_any_` / `ij_<lang>_` と **言語固有の設定が汎用設定より優先すること**を明記している。公開 `.editorconfig` にも `ij_html_attribute_wrap = normal`、`ij_html_align_attributes = true`、`ij_html_new_line_before_first_attribute = never`、`ij_html_new_line_after_last_attribute = never` という具体例がある。

ただし、これは **HTML 向け Key / Value が存在する証拠**であり、**Vue Template 内に適用されることの証明ではない**。JetBrains の Vue Template Code Style は block 言語ごとのインデント制御を提供する。具体的な `ij_vue...` / `ij_html...` の対応範囲や `when_multiline` 等の列挙値は、使用中の IntelliJ IDEA からの EditorConfig Export と実際の `.vue` Reformat で確認する。

| 検証パターン | 比較する設定 | 期待する観測 |
| --- | --- | --- |
| 複数属性（通常 HTML タグ） | HTML Wrap attributes / `ij_html_attribute_wrap` | 一行の属性が個別行へ分割されるか |
| Vue コンポーネントの `v-if`・`v-model`・`:key`・`@click` | Vue Template と HTML の Code Style | Vue の Directive も対象か、タグ種別で差があるか |
| 最初の属性・閉じ `>` / `/>` | HTML first / last attribute の改行、alignment | タグ名直後と閉じ括弧の行配置が狙いどおりか |
| 単純な1属性タグ | 同じ wrapping 設定 | `p` / `label` 等まで不要に分割されないか |
| 4-space ネストと TS | `[*.vue]` `indent_size` / Vue Template のインデント設定 | `script setup` や CSS、method chain に予期せぬ変更がないか |

なお **「Directive を含むときだけ自動改行」**という条件は、確認した JetBrains / ESLint / Prettier の標準オプションから保証できない。実際の Reformat が要求を満たさなければ、複数属性で統一する・対象を手動整形する・Template 専用の Lint に寄せるなどの妥協を比較する。**独自 Formatter やルールを先回りで実装しない。**

参照： [JetBrains EditorConfig](https://www.jetbrains.com/help/idea/editorconfig.html) / [Vue Template Code Style](https://www.jetbrains.com/help/idea/code-style-vue.html) / [HTML Code Style](https://www.jetbrains.com/help/idea/settings-code-style-html.html)。

## 3. IntelliJ で実際の Key を確定する手順

1. **Settings / Preferences → Editor → Code Style → Vue Template** の Tabs and Indents / Wrapping and Braces を変更し、Preview を確認。必要に応じて HTML Code Style も確認。
2. **Editor → Code Style → Scheme Actions → Export → EditorConfig File** で現在の Scheme を一時ファイルへ Export。対象の `ij_...` 行だけを抽出し、巨大な IDE 個人設定を丸ごと Repository に追加しない。
3. Project root の暫定 `.editorconfig` か隔離サンプルを使い、IDE の Code Style Scheme と `.editorconfig` の優先関係を確かめる。対象パターンが `[*.vue]` で正しく適用されるか確認する。
4. `app/ui/components/TravelPlanVisits.vue`、`app/ui/pages/travel-plans/[id]/index.vue`、`app/ui/pages/travel-plans/[id]/edit.vue` を Before/After 比較し、属性、閉じ括弧、ネスト、補間、directive の意味、差分量を記録する。
5. IDE の `.editorconfig` Gutter Preview を使用できる。**書式の実現性が確認できた最小限の Key のみ** `.editorconfig` として commit する。Script / CSS の望ましくない変更がないか検証する。

公式では Scheme Export と `.editorconfig` のプレビューが案内されているが、**IDE を実行して生成した EditorConfig 結果や、`.vue` 上の Reformat 成功は現時点で未計測**。

## 4. 一般 Frontend Formatter と IntelliJ の設定差異（公式資料での調査）

**調査基準：2026-10-27。** JetBrains の **IntelliJ IDEA / WebStorm 2026.2 Help**、Prettier の現行 Options / Configuration、eslint-plugin-vue の現行 Rule Reference を確認した。ここでいう「確認済み」は**公式資料に記載された機能**であって、当 Repository の IntelliJ 実機・Prettier CLI・ESLint CLI で同一 Fixture の整形結果を照合したという意味ではない。後者は §3 と §6 の実測が必要。

### 4.1 各ツールはどの単位の設定を管理するか

| 観点 | 標準 EditorConfig | Prettier | ESLint + eslint-plugin-vue | IntelliJ / WebStorm 内蔵 Formatter |
| --- | --- | --- | --- | --- |
| 主な役割 | Editor 間の共通テキスト規約。自身は Formatter ではない | Vue SFC 全体も扱える意図的に選択肢の少ない Formatter | Rule 単位の検査、対応 Rule は `--fix`。Template 専用の規則を個別指定しやすい | IDE Code Style Scheme と `.editorconfig` の `ij_*` 拡張に従う Reformat |
| 4-space の基本 | `indent_style = space`, `indent_size = 4`, `tab_width = 4` | `tabWidth: 4`, `useTabs: false`。対応する EditorConfig 値も読める | `vue/html-indent` 等を別途設定。Lint Rule がファイル全体の Formatter に自動変換されるわけではない | Vue Template / HTML / TypeScript それぞれの Indent と、標準 / JetBrains 拡張 EditorConfig |
| 複数属性の改行 | 表現できない | `singleAttributePerLine: true`：HTML / Vue / JSX の属性を一行一つへ | `vue/max-attributes-per-line`：`singleline.max` / `multiline.max` を分けられる | HTML `Wrap attributes` の `Do not wrap` / `Wrap if long` / `Chop down if long` / `Wrap always`。Vue への対応は実測 |
| 最初の属性をタグ名の下へ | 表現できない | 独立した first-attribute selector は公開 Options にない | `vue/first-attribute-linebreak`：`singleline` / `multiline` を `below` / `beside` / `ignore` で指定可能 | 公開 Export に `ij_html_new_line_before_first_attribute`。対象 Scope と実効値は検証 |
| 複数行タグの `>` / `/>` | 表現できない | `bracketSameLine` を含む全体の整形方針（欲しい形を実出力で照合） | `vue/html-closing-bracket-newline`：`singleline` / `multiline` / `selfClosingTag` を指定可能 | 公開 Export に `ij_html_new_line_after_last_attribute`。タグ・設定・言語依存 |
| `v-if` / `v-for` / `v-model` / `@event` **がある時だけ**改行 | 表現できない | 標準 Option なし（属性の意味による selector は持たない） | 上記標準 Rule は属性数・行状態を扱い、特定 Directive を条件にする仕組みではない | HTML Wrap の選択肢だけでは確約できない。Vue 固有 Arrangement は**順序**の関心で、改行条件と混同しない |
| TS/JS chain のみ continuation +2 spaces | 表現できない | chain 専用 continuation の数値 Option なし | `@stylistic/indent` の `MemberExpression` は基本インデントの倍数か `off`。4-space と chain の自動+2を一つの設定で表すのは困難 | JS / TS に `Indent chained methods` と `Indent all chained calls in a group` があるが、`ij_continuation_indent_size = 2` は chain 限定ではない。正確な幅は要実測 |
| 再現性 / CI | Editor ごとに解釈。標準項目は幅広く共有 | Version / Config 固定 + CLI `--check` で確認可能 | Version / Config 固定 + ESLint CLI で検査可能。fix の適用範囲に注意 | `ij_*` を非 JetBrains Tool に解釈させる保証はない。IDE Version と Formatter 設定も記録する |

資料： [EditorConfig 標準仕様](https://editorconfig.org/)、
[JetBrains EditorConfig](https://www.jetbrains.com/help/idea/editorconfig.html)、
[JetBrains Vue Template](https://www.jetbrains.com/help/idea/code-style-vue.html)、
[JetBrains HTML](https://www.jetbrains.com/help/idea/settings-code-style-html.html)、
[WebStorm TypeScript Code Style](https://www.jetbrains.com/help/webstorm/settings-code-style-typescript.html)、
[Prettier Options](https://prettier.io/docs/options)、
[Prettier Configuration](https://prettier.io/docs/configuration)、
[vue/max-attributes-per-line](https://eslint.vuejs.org/rules/max-attributes-per-line)、
[vue/first-attribute-linebreak](https://eslint.vuejs.org/rules/first-attribute-linebreak)、
[vue/html-closing-bracket-newline](https://eslint.vuejs.org/rules/html-closing-bracket-newline)、
[ESLint Stylistic indent](https://eslint.style/rules/indent)、
[Biome Configuration](https://biomejs.dev/reference/configuration/)。

### 4.2 プロパティの名前が似ていても優先順位や作用範囲は異なる

- **標準 EditorConfig → JetBrains**：`.editorconfig` の指定値は現在の IDE Code Style Scheme に重ねられ、指定しない項目は Scheme に残る。一般 `ij_...`、対応言語の `ij_any_...`、言語固有 `ij_<lang>_...` があり、**同じ設定の競合時は言語固有が common / generic より優先**する。ファイルが `.vue` なら `[*.html]` Section がそのまま当たるわけではなく、`[*.vue]` で HTML Domain Key が実効になるかは別の検証事項。
- **EditorConfig → Prettier**：Prettier は `.editorconfig` の一部（`indent_size`, `indent_style`, `max_line_length`, `end_of_line` 等）を読んで対応する設定へ変換する。ただし **Prettier 自身の設定ファイルで上書き**される。`ij_html_...` が Prettier の属性折り返し Option に変換されるわけではない。独立した `singleAttributePerLine` は Prettier 設定で指定する。
- **ESLint → Prettier / IntelliJ**：ESLint の Template Rule と Formatter は別機構。同じ SFC に複数の `--fix` / Reformat をかければ最後の実行結果によっては差分が往復する。どれを Formatting Authority にするか先に決め、Rule の重複 enforcement を避ける。
- **IntelliJ 内の Formatter 選択**：IDE 自身の Reformat と **Prettier を default formatter / Run on 'Reformat Code' / Run on save に指定した状態**は別。`Ctrl+Alt+L` で必ず JetBrains 内蔵 Formatter が動くと思わない。比較時は Prettier 統合を明示的に確認し、意図しない二重整形を防ぐ。[JetBrains Prettier Integration](https://www.jetbrains.com/help/idea/prettier.html)。
- **Attribute Order と Formatting**：Vue の `vue/attributes-order` や IntelliJ Vue Template の Arrangement は属性の**並び替え**を扱う。まず **行分割のみ** を確認し、属性順変更をこの Task に混ぜない。

### 4.3 最小設定の比較候補（採用済み設定ではない）

標準 EditorConfig が共有できるのは、まずインデントや改行コードなどの基本規約。

```editorconfig
# 検証用の共通値。Repository に導入した設定ではない。
root = true

[*.vue]
indent_style = space
indent_size = 4
tab_width = 4
```

Prettier は例えば次の選択が可能だが、**属性の数が複数なら Directive の種類によらず影響し、Template 以外も再整形され得る**。

```json
{
  "tabWidth": 4,
  "useTabs": false,
  "singleAttributePerLine": true,
  "bracketSameLine": false
}
```

eslint-plugin-vue では Template Attribute / Closing Bracket について相互に関連する Rule を指定できる（**Config Schema の比較例であり、この PR で ESLint を導入しない**）。

```json
{
  "rules": {
    "vue/max-attributes-per-line": ["error", {
      "singleline": { "max": 1 },
      "multiline": { "max": 1 }
    }],
    "vue/first-attribute-linebreak": ["error", {
      "singleline": "ignore",
      "multiline": "below"
    }],
    "vue/html-closing-bracket-newline": ["error", {
      "singleline": "never",
      "multiline": "always",
      "selfClosingTag": {
        "singleline": "never",
        "multiline": "always"
      }
    }]
  }
}
```

この組合せをもって `<div v-if ... class ...>` が**必ず想定の行構成へ fix される**と断定しない。Formatter と Linter は独立に検証する。JetBrains は `ij_html_attribute_wrap` 等の公開実例があるが、`[*.vue]` 向けに転記する値・Scheme との関係は **実 IDE Export / Preview を確認するまで候補止まり**。

### 4.4 最小 Fixture と検証結果の記録形式

次の**同じ入力**に対し、(A) IntelliJ 内蔵 Formatter、(B) JetBrains EditorConfig 候補あり/なし、(C) Prettier CLI、(D) ESLint `--fix`（必要なら）の **出力を別ファイルへ退避**して比較する。実行した Tool Version と IDE Code Style Scheme、Prettier on save / Reformat 設定も記録する。

```vue
<template>
    <p class="kicker">PLAN YOUR JOURNEY</p>
    <div v-if="placeListQuery.isError.value" class="message message--error" role="alert">...</div>
    <TravelPlanVisitInput v-if="hasPlan" v-model="form.placeIdsToVisit" :places="places" @change="updatePlaces" />
    <button v-for="place in places" :key="place.id" type="button" :disabled="pending" @click="selectPlace(place.id)">Choose</button>
</template>
```

記録項目：

1. 1属性の `p` が1行のままか、複数属性をどう分割したか。
2. Directive・Binding・Event が別行になったか、属性順が保持されたか。
3. `>` / `/>` の改行位置、alignment か4-space階層インデントか。
4. 単純な静的複数属性も常に改行するか、長いときだけか。
5. `<script setup lang="ts">` と `<style>` まで書式が変化したか、連鎖呼出しの continuation が本当に局所制御できたか。
6. 2度続けて Reformat して Diff が残らないか、別 Tool の実行で整形が往復しないか。
7. Vue Template の HTML 系 Key が `[*.vue]` に作用したか、GUI Setting と Export にある Key / Value が一致するか。

**現段階の結果：Vue Template は仕様資料に基づく比較まで完了、CLI / IntelliJ の実測は未完了。** この環境では IntelliJ / WebStorm の GUI Reformat と user-specific Code Style Export を実施できない。実機の結果が揃う前に推測で `.editorconfig` を更新したり、Formatter を Dependency に追加したりしない。TS/JS の調査・実験計画も次節に追加する。

## 5. TypeScript / JavaScript の4-space・メソッドチェーン例外調査

### 5.1 目標を二つに分ける

**A. 一般階層インデントを4 spaces**：`if` / `function` / `class` / `try` / object literal 等の階層。Vue SFC の `<script setup>` 内と通常の TS/JS Files の両方を対象にする。

**B. チェーン継続行のみ+2 spaces**：これは「すべての continuation indent は 2 spaces にしたい」という目的ではない。たとえば **`plan` という短い変数名に対し、`.filter` / `.map` を4 spaces先へ置くと離れすぎて見える**ため、同じ式の連続であることが視覚的に分かる程度へ近づけたい、という **typographic balance** が主目的。

```ts
// 比較対象 A：ブロック幅とチェーン継続幅が同じ
plan
    .filter(...)
    .map(...)

// 比較対象 B：チェーン継続幅だけ小さくする（第一候補）
plan
  .filter(...)
  .map(...)
```

ここでチェーンの2 spacesは **`plan` の式の開始位置から相対的に2 spaces**。すべての行を絶対的に2 spacesへ配置する意味ではない。Block の 4-space は維持する。

ツールが独立した幅を設定できるか調べるが、**視覚的バランスを試したいという仮説を、検証前から例外なしの永続規則にしない**。たとえば長い変数名や深いネストの chain まで固定+2が見やすいかは別途比較する。次の例も好みの**検証ターゲット**（どの Formatter がこれを出せるか未計測）。

```ts
function findActivePlanIds(plans: readonly Plan[]): string[] {
    return plans
      .filter(plan => plan.active)
      .map(plan => plan.id)
}
```

上の `return plans` はブロック内の4 spaces、`.filter` / `.map` は「`return plans` の行から追加の2 spaces」であって、**ファイル左端から2 spaces固定ではない**。同じ chain でも宣言式・`await`・`return`・関数引数の内側では Anchor が異なるため、単純な文字列置換では検証できない。

### 5.2 IntelliJ / WebStorm：配置方法と継続幅は別

JetBrains の JavaScript / TypeScript Code Style は次を個別に公開する。

| 設定 | 公開された意味 | Chain +2 との関係 |
| --- | --- | --- |
| `Indent` = 4 | 階層インデント幅 | 要望 A を満たす候補 |
| `Continuation indent` = 2 | array / expression / method call / declaration 等、**チェーンに限定しない**継続インデント幅 | Chain を2にできる場合も、それ以外の継続行に影響する。チェーン専用値ではない |
| `Indent chained methods` | チェーンの第二以降のメソッドを最初の呼出・対象 object に対してどう配置するか | **align / indent policy** を調整できるが、独立した数値幅の指定と同義ではない |
| `Indent all chained calls in a group` | First call も含めたチェーン全体のインデント | 有効 / 無効で Anchoring が変わる。上記と併用する |
| `Wrapping and Braces` の method-call chain wrapping | チェーンを改行する条件 | **改行するか**と**改行後に何 spaces 置くか**を区別する |

JetBrains 自身が運営する公開 OSS Repository の `.editorconfig` には、`ij_typescript_indent_chained_calls`, `ij_typescript_use_chained_calls_group_indents`, `ij_typescript_method_call_chain_wrap`, および `ij_javascript_indent_chained_calls`, `ij_javascript_use_chained_calls_group_indents` の Export 例がある。**Key 名が公開ファイルに存在することは確認できるが、使用中 IDE の Version / `.vue` の `<script>` / `[*.ts]` / `[*.js]` での有効性、Export 値と実出力は未確認**。

候補：
```editorconfig
# 検証案。どの Scope で有効か GUI Export と Reformat が必要。
[{*.ts,*.tsx,*.mts,*.cts,*.js,*.jsx,*.mjs,*.cjs,*.vue}]
indent_style = space
indent_size = 4
tab_width = 4

# 以下は「すべての continuation」に作用する可能性があるため
# チェーンだけ+2の確定設定ではない：
# ij_continuation_indent_size = 2
```

公開 Key を前提に `ij_typescript_...` / `ij_javascript_...` の ON/OFF Matrix と、GUI の `Indent` / `Continuation indent` の値を組み合わせて実 Reformat する。**`ij_continuation_indent_size=2` だけで要件達成と見なさない**。

資料：[JetBrains JavaScript Code Style](https://www.jetbrains.com/help/idea/settings-code-style-javascript.html)、[JetBrains TypeScript Code Style](https://www.jetbrains.com/help/webstorm/settings-code-style-typescript.html)、[JetBrains EditorConfig](https://www.jetbrains.com/help/idea/editorconfig.html)、[JetBrains Arend の EditorConfig 公開例](https://github.com/JetBrains/Arend/blob/master/.editorconfig)。

### 5.3 Prettier / Biome / ESLint Stylistic

| 手段 | 4-space 設定 | Chain だけ+2 を表せるか |
| --- | --- | --- |
| Prettier | `tabWidth: 4`, `useTabs: false` | 公開 Options に専用設定はない。 `overrides` は**File Pattern ごとの変更**で、AST 上のメソッドチェーンだけを2にする設定ではない |
| Biome | `formatter.indentStyle: "space"` / `formatter.indentWidth: 4`、TS/JS は `javascript.formatter` で調整可能 | 現行公開 Configuration に専用 Option は見当たらない。Vue SFC の対象範囲と Formatter 互換は別途確認 |
| ESLint Stylistic | `@stylistic/indent: ["error", 4]` | `MemberExpression: 1` は4 spaces、`0` は0 spaces、`2` は8 spaces等の**倍数**。`off` で Chain を検査対象から外して**手作業の+2を保持する余地**はあるが、**2 spaces の自動 fix や規約強制ではない** |

古い ESLint Core `indent` は非推奨であり、現在の Style Rules を採用する場合は `@stylistic/indent` を調べる。typescript-eslint の旧 Formatting Rules も廃止されているため、`@typescript-eslint/indent` を新規採用する案を第一候補にしない。

**重要：** `@stylistic/indent` で `MemberExpression: 'off'` を使う場合、`MemberExpression` がすべて「メソッドを呼ぶチェーン」ではない（単なる `obj.prop` や Optional Chaining も含む）。正確にメソッドチェーンだけ例外を強制したいなら標準 Rule で満たせるか確認し、満たせなければ規約・手動維持と CI 自動強制の境界を明示する。**独自 ESLint Rule を最初から書くための理由にしない**。

資料：[Prettier Options](https://prettier.io/docs/options)、[Prettier Configuration Overrides](https://prettier.io/docs/configuration)、[Biome Configuration](https://biomejs.dev/reference/configuration/)、[ESLint Stylistic indent](https://eslint.style/rules/indent)、[ESLint indent 非推奨](https://eslint.org/docs/latest/rules/indent)、[typescript-eslint Formatting 方針](https://typescript-eslint.io/linting/troubleshooting/formatting/)。

### 5.4 TS / JS と Vue Script を使った共通 Fixture

実機比較では、最低限次のパターンを同じ初期状態・同じ Reformat 操作で観測する。

1. **Block**：`function`, `if`, `try/catch` の通常の4-space。
2. **Chain**：短い変数名 `plan` と長い変数名の両方について、`plan` の直下の `.filter` / `.map` が +2 と +4 でどう見えるかを比較。`return plans` や深いネストでも式の開始位置から相対的に +2 となるか確認。
3. **Plain member access**：`obj\n  .property` をチェーンと同様に扱うか。optional `?.`、`await`、`Promise.then().catch()`、call-site / declaration chain を比較。
4. **Non-chain continuation**：長い関数引数、array、object、`?:`, type union / generic。generic continuation=2 の副作用を調べる。
5. **File context**：通常 `.ts`、`.js`、Vue `<script setup lang="ts">`。Vue Template / Script / Style がどの Code Style Domain を読むか確かめる。
6. **Stability**：2回の Reformat が同じ Output、IDE vs CLI Formatter の往復が起きない、Semicolon/Quote/Import Sort 等の無関係な diff が混ざらない。

記録：IntelliJ Version、GUI Scheme/値、Export された `ij_...` Key、対象 Scope、Prettier / Biome / ESLint の Version、Command、Before/After Diff、**実現できた点とできない点**。単独で IntelliJ 実出力が未取得なら、`4 + chain 2` を採用済みの規約と書かない。

## 6. 段階的な実装と完了条件

- **Phase 1（Template を先行）**：まず代表3 SFC の Template 部分だけを変更。単純なタグやロジックの意味を変えず、`v-if` / `v-for` / `:key` / `v-model` / `@event` と閉じ括弧の可読性を比較する。
- **Phase 2（TypeScript / JavaScript）**：通常4-space と chain +2 の実現性を検証し、小さい `.ts` / `.js` / Vue Script の対象から適用。Template を直して終了ではなく、両方の書式を完成目標にする。Formatter の違いを考慮し、Format-only の差分と動作変更を混ぜない。
- EditorConfig 導入時は JetBrains 固有 Key の目的、対応 IDE / 他 Editor での無視、標準 EditorConfig の効果を説明する。**Vue Template / TS / JS は原則4 spaces**。TS/JS chain +2 は *formatter が実際に保証できる範囲* と *手動維持に留まる範囲* を区別する。
- `npm test`, `npm run typecheck`, `npm run build`, `git diff --check`。差分は整形のみで、Domain / UseCase / Execution / UI behavior / DOM 構造を変えない。
- 妥当な規則が決まった後で他の SFC へ段階展開し、**大規模な Formatter 変更と機能開発の差分を別 PR に分ける**。

**作業順：#60 終了 → #67 で Vue Template のフォーマット方針と代表 SFC を先に検証・適用 → TS/JS の4-space と Chain +2 の実験・小規模適用 → 変更量と検証結果を見て他ファイルへ段階展開。** Vue Template が優先でも、**TS/JS は同じ Formatting 検討の対象**とする。
