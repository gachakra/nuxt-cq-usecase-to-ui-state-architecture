# Vue Template Formatting と IntelliJ EditorConfig — 調査・適用計画

> **Status: Planned / Verification required。** 開発時 API 遅延 PR #60 の次に着手する。ここでの設定候補は最終確定ではなく、IntelliJ の Reformat を実測してから採用する。現行の Template のコードや Runtime contract はこの調査コミットで変更しない。

## 1. 目的と優先順位

Nuxt 4 / Vue 3 の `<template>` 内で複数属性が1行に密集し、条件・反復・キー・v-model・イベントが読みづらい。**TS/Script 全体の好みの整理より Template を先に改善する**。

- ネストは Space / 4-space を基本とする。単純な1属性タグは短いままでよい。
- 複数属性、特に `v-if`, `v-else-if`, `v-for`, `:key`, `v-model`, `@click` / `@submit` 等を持つ複雑なタグでは、属性ごとに視線を追える改行を優先する。
- 属性の**並び替え**と**改行**は別の操作。Formatter の都合で directive / binding / handler を無闇に並び替えない。
- `script setup` のコードスタイル、TS method chain の 2-space continuation、CSS 並び替え、Architecture や State Semantics は Template 整形に巻き込まない。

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

`ij_html_attribute_wrap` の値の候補として `normal`（長い場合）/ `on_every_item`（長いときに各属性へ）/ `split_into_lines`（常時各属性へ）が JetBrains 方式の公開 Export で見られる。ただし**`[*.vue]` に HTML 用のキーを書けば同じ表示になるとは確定していない**。Vue SFC は IntelliJ の **Editor > Code Style > Vue Template** の設定を持ち、ファイルのトップレベルタグにおける indent / block language への委譲も関与する。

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

## 4. 他ツールとの比較

| ツール | Vue Template に対する価値 | この要件における注意 |
| --- | --- | --- |
| IntelliJ Code Style + `ij_...` | 現在使う IntelliJ の Reformat を正確に調整可能 | JetBrains 以外の Editor / CI に同じ効果を期待できない。Vue 固有の動作は実測必須 |
| `eslint-plugin-vue` | `vue/max-attributes-per-line` / `vue/first-attribute-linebreak` 等で検査・fix できる | 属性の個数と改行位置を扱う規則であり、**`v-if` を含む場合だけ必ず改行**を標準オプションで確実に表せると仮定しない |
| Prettier | `singleAttributePerLine` で Vue を含む複数属性の改行を強制できる | 一般的な全体 Formatter。Script / Style を巻き込む差分、選択的な Directive 対応に制約 |

- [ESLint Vue: max-attributes-per-line](https://eslint.vuejs.org/rules/max-attributes-per-line)
- [ESLint Vue: first-attribute-linebreak](https://eslint.vuejs.org/rules/first-attribute-linebreak)
- [Prettier: singleAttributePerLine](https://prettier.io/docs/options)

この Repository の現在の `package.json` は ESLint / Prettier を整形用途に導入していない。無闇に両方導入するのではなく、**IDE で狙う整形が再現できるか**、CI との一致まで必要か、という具体的な条件から最小構成を選ぶ。

## 5. 次の実装の完了条件

- 最初は代表3 SFC の **Template formatting のみ**を変更。単純なタグやロジックの意味を変えず、`v-if` / `v-for` / `:key` / `v-model` / `@event` と閉じ括弧の可読性を比較する。
- EditorConfig 導入時は JetBrains 固有 Key の目的、対応 IDE / 他 Editor での無視、標準 EditorConfig の効果を説明する。4 spaces を前提にしつつ、TS method chain 限定 2-space は自動達成と主張しない。
- `npm test`, `npm run typecheck`, `npm run build`, `git diff --check`。差分は整形のみで、Domain / UseCase / Execution / UI behavior / DOM 構造を変えない。
- 妥当な規則が決まった後で他の SFC へ段階展開し、**大規模な Formatter 変更と機能開発の差分を別 PR に分ける**。

**作業順：#60 終了 → この Formatting PR で IntelliJ 設定の実測・最小設定・代表 Vue Template の整形 → 他 SFC へ段階展開。**
