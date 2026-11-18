# IntelliJ Formatting 検証 — 2026-10-29

> 以下は当時の方針と実測の履歴。現行の規約は [Formatting principle](../coding-rules.md#15-formatting-principle) を参照する。

## 対象と方針の更新

PR #67 は確認時点で OPEN / Draft、HEAD は `ca9eff4b85e61c95212406a1829827c75ebe0b9f`。
PR 本文と既存コメントは旧方針の通常4-space / chain-only +2のまま。
今回はユーザーが提示した新しい Architect 指示を優先し、**通常2-space / 継続4-space / 属性整列ON**へ調整した。

初回の実測はこのチャットの worktree、HEAD `d8accd9883d169ea29f03ba7e3faba9cbd34b6b2` に既存の Loading UX 等の未コミット変更がある状態で行った。
実コードの対象は次の3 SFC。後述のとおり同じ worktree をPRブランチへ切り替え、Formatting差分だけを移した。PR #67 の remote HEAD は変更していない。

- `app/ui/components/TravelPlanVisitInput.vue`
- `app/ui/components/TravelPlanVisits.vue`
- `app/ui/pages/travel-plans/[id]/index.vue`

`useTravelPlanDetailPageModel.ts` も実コードの検証対象にした。Repository の全ファイルを一括整形していない。
`.editorconfig` と `docs/agent/coding-rules.md` を整合させ、再現用の小さい Fixture を保存した。

## 環境と実行方式

- macOS arm64 / Node 24.22.1 / Vitest 5.0.5。
- **IntelliJ IDEA 2026.2.3 / build IU-262.10968.63 の実 Formatter**を使用。
- GUI を操作した結果ではない。個人設定と既存 IDE instance を触らず、`IDEA_PROPERTIES` の config / system / plugins / log を一時 directory へ隔離した CLI 実測。
- Factory defaults に各候補の `.editorconfig` を重ね、`format.sh -allowDefaults` で実ファイルのコピーを整形した。
- 最初の起動は sandbox の Unix domain socket 制限で失敗。許可された実行環境で同じ隔離 Formatter を実行した。
- GUI Code Style の Export と、個人 Scheme `Default (1)` を使う GUI Reformat / on-save の組合せは未検証。

## 設定比較

同じ Before の Vue / HTML / JS / TS を7 profileで比較した。

| Profile | 主な差 | 実出力 |
| --- | --- | --- |
| 従来設定 | `.vue` の generic continuation=2 | Vue Script の引数も+2になった。JS/TS専用のcontinuation指定だけでは、この SFC の実出力は+4にならなかった |
| 採用候補 | generic continuation=4、align=true、wrap=normal、first=never、last=when_multiline、keep=true | 短いタグの同行先頭と、Componentの先頭改行を両方保持。長いタグは折り返した |
| first=when_multiline | 複数行なら先頭属性も下へ | `ul` / `li` の手動同行先頭まで移動するため不採用 |
| wrap=off | 自動折り返しなし | 手動改行は残るが、長い一行もそのまま残る |
| last=never | 自動折り返し後の閉じ記号を同行へ | 長い self-closing Component の閉じ記号が末尾属性と同行になった |
| keep=false | 既存改行を保持しない | 短いタグやComponentの手動改行が畳まれるため不採用 |
| align=false | 継続幅だけで配置 | 同行先頭に続く属性がその桁へ揃わず、+4の位置になった |

**`[*.{vue,html}]` の `ij_html_*` が Vue Template にも作用することを実出力で確認した。**
HTML 単体にも同じ profileを適用した。標準 / HTML / Vue固有の全設定の一般的な互換性まで保証する結果ではない。

## 共有設定へ反映した範囲

[`.editorconfig`](../../../.editorconfig) が実際の共有設定。

- Frontend の通常インデント2、space、LF、120文字を折り返し検討の目安にする。
- JS / TS / Vue / HTML の generic continuation は4。Vue Scriptも参照するため `.vue` 全体の値を揃える。
- CSS系のcontinuationは従来の2を維持する。
- JS / TS の引数と宣言 parameter は列揃えを無効化し、continuation幅を利用する。
- JS / TS は既存改行を保持。`{ initial: 'server' }` / `import { name }` の内側に空白を入れ、importの自動折り返しはOFF。
- HTML / Vue の属性整列ON、Wrap if long (`normal`)、先頭属性の自動改行なし (`never`)、複数行の閉じ記号は改行 (`when_multiline`)、既存改行を保持。

通常2 / 継続4は、引数、式、method chain、宣言 parameter、Vue Scriptで確認した。
callback の `{ ... }` 内は通常のBlockとして2ずつ深くなる。
配列・object literal の要素は今回の Formatter で通常の2-space階層になった。
**「同じ文の2行目以降が例外なく+4」になる規則ではない。**

120文字は一般的な検討基準。import は自動分割せず、意味がまとまった140〜160文字の行も許容する。
タグ名・Directiveの種類・属性数だけで、先頭位置や改行を自動選別する設定は追加していない。

## Template の Before / After

代表例: `TravelPlanVisits.vue` の属性群。属性の順序・値は維持する。

Before:

```vue
        <div
            v-if="hasPlaceError"
            class="message message--error"
            role="alert"
        >
```

After:

```vue
    <div v-if="hasPlaceError"
         class="message message--error"
         role="alert"
    >
```

同行先頭がある `div` では、後続属性は `<div ` の幅により行頭+5になる。
`ul` / `li` なら+4になる。**Align attributesがcontinuation幅より優先する**ためであり、指定された方針に沿う。

短い `p` や `<option value="" disabled>` は一行を維持した。
`v-for` / `:key` は手動で複数行にし、短いタグでは先頭属性を同行に残した。
長いComponent名は、少数属性でも先頭からの改行を許容した（次はFixture内の例で、実Componentの追加ではない）。

```vue
    <TravelPlanVisitDestinationSelector
        v-model="selectedDestination"
    />
```

長いComponentの先頭属性を同行にすると、後続属性もタグ名の右まで揃って横幅を消費する。
その場合は先頭属性から手動で改行する。3属性の短い静的タグも自動では一行に残る場合があり、必要な展開は人が判断する。

## 本文 whitespace と再整形の安定性

当初の候補では `>Notice</div>` や `>{{ place.name }}</li>` の閉じタグ前に改行が追加された。
Vueがその改行をText nodeの空白へ正規化するため、属性の整列だけに見えてもrender結果が変わり得た。

`ij_html_keep_line_breaks_in_text=true` だけでは抑止できず、inline-content保持タグの `*` 指定も今回の出力を抑止しなかった。
そこで `ij_html_do_not_break_if_inline_tags` の既定のheading / pに、今回のSFCで本文を持つ `li` / `option` / `button` / `div` / `Button` / `RouterLink` / `component` を明示して検証した。
既存の本文改行を保ち、新しい末尾空白の追加を抑止できた。

- 最終3 Templateのrender codeのtoken / ASTは変更前と一致。Textのliteralも比較対象に含む。
- 3 SFC のScriptは TypeScript transpile後の出力が変更前と一致。実際の変更はchain継続行の幅。
- Style blockは3つともbyte一致。CSS、DOM、属性順、Event、Query / Commandの振る舞いを変更していない。
- TS PageModelは出力JSのtoken / ASTが変更前と一致。
- 最終候補の**実コード4 files + Vue / HTML / JS / TS Fixture 4 files = 8 filesすべてで、2回目のIntelliJ整形がbyte一致**。

この保持対象リストは将来の全Componentを自動的に覆わない。新しい本文付きComponentへ展開するときは、Textの比較と2回目の整形を確認する。
`pre` / inline要素等を含む任意のSFC全体に、今回の結果を無検証で一般化しない。

## Prettier / ESLint

Repository rootにはPrettier / ESLint configがなく、package.jsonの直接依存やscriptsにもFormatter / Lintは登録されていない。
`.idea/workspace.xml` にはESLintのautodetect情報があるが、IDE個人設定やon-saveの全経路まで実測した結果ではない。

隔離済みのPrettier 3.9.10へ同じFixtureを渡し、tabWidth=2 / printWidth=120でも短い引数・chain・Vue属性が再配置されることを確認した。
IntelliJで保持した複数行の `createQueryExecution(...)` が一行へ畳まれる例がある。
`ij_*` をPrettier / ESLintへ共通設定として渡すことはできないため、今はIntelliJ + 手動判断をAuthorityとし、他Formatterの自動修正を同じ範囲へ重ねない。
依存追加、Lint設定・CI導入、既存Toolの削除は実施していない。

## 再現用Fixture

[Template.vue.txt](../fixtures/formatting/Template.vue.txt) と [Continuation.ts.txt](../fixtures/formatting/Continuation.ts.txt) は、今回の最終設定で2回目の出力が安定する小さい入力。
Repository rootで、一時directoryへコピーして実行する。個人IDE設定は使わない。

```bash
format_dir=$(mktemp -d /private/tmp/pr67-formatting.XXXXXX)
cp .editorconfig "$format_dir/.editorconfig"
cp docs/agent/fixtures/formatting/Template.vue.txt "$format_dir/Template.vue"
cp docs/agent/fixtures/formatting/Continuation.ts.txt "$format_dir/Continuation.ts"
cat > "$format_dir/idea.properties" <<EOF_PROPERTIES
idea.config.path=$format_dir/config
idea.system.path=$format_dir/system
idea.plugins.path=$format_dir/plugins
idea.log.path=$format_dir/log
EOF_PROPERTIES
IDEA_PROPERTIES="$format_dir/idea.properties" \
  '/Applications/IntelliJ IDEA.app/Contents/bin/format.sh' \
  -allowDefaults "$format_dir/Template.vue" "$format_dir/Continuation.ts"
```

同じ2 filesを保存して再実行し、`cmp` / `diff` で差分を確認できる。
CLIはローカルsocketを利用するため、制限されたsandboxでは実行できない場合がある。

## 検証結果と残る境界

初回の `d8accd9` + 既存未コミット変更 + 整形候補を、このworktreeで検証した。

| Check | 結果 |
| --- | --- |
| `npm test` | 38 files / 633 tests 成功 |
| `npm run typecheck` | Nuxt + type contract tests 成功 |
| `npm run build` | 成功 |
| `git diff --check` | 成功 |
| IntelliJ CLI 再整形 | 全8 filesで2回目に差分なし |
| Vue render / Script / Style の比較 | 上記の一致を確認 |
| GUI / Export / 個人Scheme / on-save | 未実施 |

タグ数・Directive・タグ名長による選択は人が担い、Formatterはその改行と配置を保つ。
全文字列・全Componentでのwhitespace保証、IDE個人設定との差、配列等のcontinuation例外は残る制約。

## PRブランチへ作業場所を統一

ユーザーの指示により、同じworktreeを `chore/vue-template-formatting` へ切り替えた。
branchは `origin/chore/vue-template-formatting` を追跡し、HEADは `ca9eff4b85e61c95212406a1829827c75ebe0b9f`。
切り替え前の22 filesは完全なバックアップと名前付きstashへ保存し、各fileのbyte一致を確認した。
Loading UX、Toast、依存ファイル等の変更はPRブランチへ持ち込んでいない。

3 SFCをPRの元コードに対するFormatting-onlyとして再構成し、renderのtoken / AST、Scriptの出力JS、Styleの一致を確認した。
PR元コードに存在しなかった本文末尾の空白も移植しない形にした。

| PRブランチへ移した後の確認 | 結果 |
| --- | --- |
| `npm test` | 35 files / 588 tests 成功 |
| `npm run typecheck` | 成功 |
| `npm run build` | 成功 |
| `git diff --check` | 成功 |
| IntelliJ再整形dry-run | 3 SFCすべて変更なし |
| PR HEADに対するrender / Script / Style比較 | Formatting以外の変更なし |

初回の633 testsは別の基点と機能変更を含む検証であり、このPRブランチの実績として流用しない。
Commit / Push / PRコメントは未実施。PR #67はDraftのまま。
公開時には旧PR本文と新方針の整合も確認する。

資料: [IntelliJ CLI Formatter](https://www.jetbrains.com/help/idea/command-line-formatter.html)、
[EditorConfig](https://www.jetbrains.com/help/idea/editorconfig.html)、
[Vue Template](https://www.jetbrains.com/help/idea/code-style-vue.html)、
[HTML Code Style](https://www.jetbrains.com/help/idea/settings-code-style-html.html)、
[公開されたHTML設定キー](https://android.googlesource.com/platform/tools/adt/idea/+/refs/heads/mirror-goog-studio-main/.editorconfig)。


## ローカルコミット後のユーザー確認に基づく更新

設定・Docの5 filesは `0fdcaa6` としてローカルコミット済み。pushはしていない。
以降はコード全体のFormattingとユーザーの追加指示に対する未コミットの調整であり、上記の3 SFC限定・未Commit時点の記録とは区別する。
最新の共有設定と規約は `.editorconfig` / `docs/agent/coding-rules.md` を参照する。

### 採用した調整と試用設定

- `catch` / `else` / `else if` は直前の `}` から改行する。JS / TS双方の `catch_on_new_line` / `else_on_new_line` をtrueにした。
- 空のconstructor / method / functionは `{}` を保持する。`keep_simple_methods_in_one_line` / `keep_simple_blocks_in_one_line` をtrueにした。
- 短いActionのguard前や、通知とrefresh等の短いcallback body冒頭には空行を機械的に追加しない。既存規約にあるcompact bodyの例外を実コードへ適用した。
- 短い起点は最初のmethodと同行に残す。Zodは `z.string()` / `z.object(...)` 等の型の入口を一体で読み、短い検証は一行、長い検証や複数検証は型の次から改行する。
- 単一sourceの短い `watch` は `watch(execution.completion,` の形を許容する。
- CSSの短い1プロパティrule / keyframeは一行を保持する。`ij_css_keep_single_line_blocks = true` を `.vue` のstyleにも適用した。
- 5文字以下のタグ（`input` / `label` を含む）は先頭属性を同行に置く。6文字以上のタグは必要に応じて先頭属性から改行する。属性順・値は変更しない。
- 開始タグが複数行の場合、単純な本文は次行、閉じタグも別行に置く。隣接inline要素間の空白が意味を持つ箇所へ一般化しない。
- **Objects: Align on valueを試用**する。実Formatterで値0 / 1 / 2を比較し、1がvalue開始位置、2がcolonの位置を揃えることを確認した。共有キーは `ij_javascript_align_object_properties = 1` / `ij_typescript_align_object_properties = 1`。
  同じ一時IDE環境を再利用した比較では設定変更が一部へ反映されなかったため、最終確認は起動ごとにconfig / system / plugins / logを新規directoryへ分離した。実Schemaと定数objectへvalue整列が適用されることを改めて確認した。

```ts
const values = {
  id:           1,
  longProperty: 'sample',
  active:       true,
}
```

通常Blockとobject propertyの階層は2 spacesのまま。value整列はコロン後の空白であり、propertyだけ4 spacesにする設定ではない。
今回のIntelliJではobject property単独を4にする設定を確認できず、手動4-spaceの入力は2へ戻った。

### Indexed access typeの配置（ユーザー確認後の更新）

当初は15 filesで2 / 4 / 2の配置を手動保持したが、後続のユーザー指示により、その例外は撤回した。
`typeof` / `keyof` / 閉じ `]` はすべてIntelliJの実出力に揃える。

```ts
export type TravelPlanStatus =
    typeof TravelPlanStatus[
        keyof typeof TravelPlanStatus
        ]
```

今回のIntelliJ 2026.2.3では上の4 / 8 / 8になる。閉じ `]` だけの手動補正は以後行わない。
ユーザーの共有ファイル上での最新編集を維持したうえで、型のASTが変わらないことも確認した。

### 意味の保持と本文の改行

JS / TS / MJSは型・識別子・literalを含むAST、CSSはselector / property / value / 順序を含むASTで比較した。
例外として `tests/ui/RouteName.test.ts` の1 assertionは、Page metaの `name:` 後の空白幅に依存する固定文字列照合から正規表現へ変更した。value整列により2 casesが失敗したためであり、同じroute nameの照合を維持した。AST比較でもこの1 assertion以外の変更がないことを確認した。
VueはscriptのAST、DOM構造、属性値・順序、式、本文を比較した。
本文改行により次の5 SFCで、render文字列の前後に空白が加わった。これはユーザー指定の本文改行に伴う差分として明示的に許容し、文字列の中身・式・要素・属性が変わらないことを確認した。

- `app/ui/components/TravelPlanVisitInput.vue`
- `app/ui/components/TravelPlanVisits.vue`
- `app/ui/pages/travel-plans/[id]/edit.vue`
- `app/ui/pages/travel-plans/[id]/index.vue`
- `app/ui/pages/travel-plans/new.vue`

先の3 SFC限定検証と異なり、今回のrender文字列はbyte一致ではない。inline子要素同士の境界を改行する変更は行っていない。

### 全コードでの最終確認

対象はtracked JS / TS / MJS / Vue / CSS 212 files。依存・生成物・lockfile・Shell / Pythonは今回のJS / TS / Vue規約の一括整形から除いた。
最終差分での確認結果:

| Check | 結果 |
| --- | --- |
| アプリ側の型・式・literal / CSS / Template構造比較 | 上記の本文境界空白を除いて一致 |
| `npm test` | 35 files / 588 tests 成功 |
| `node --test scripts/tests/*.test.mjs` | 23 tests 成功 |
| `npm run typecheck` | 成功 |
| `npm run build` | 成功 |
| `git diff --check` | 成功 |
| 新規IDE環境での再整形dry-run | 手動例外を撤回後、全212 filesで追加差分なし |
| 更新したTS / Vue Fixture | 2 filesとも新規IDE環境での再整形に差分なし |

設定・Doc・Fixtureを含む追加変更はすべて未commit / 未stage。HEADは引き続き `0fdcaa6`、pushはしていない。


型の手動補正撤回後は、全212 filesのAST比較（今回の差分で意味の変更なし）と再整形dry-runを確認した。
型チェック（`npm run typecheck`）と `git diff --check` も成功。今回も追加Commit / Pushは行っていない。


## Object literalの4-space indentを記述規約として採用

後続のユーザー指示により、IntelliJの一括整形は今回の初期調整までとし、Stylisticは追加せずに、複数行object literalの内側を追加4 spacesで記述する方針へ更新した。
上記のIntelliJ再整形の安定性はこの更新より前の検証結果であり、以後のコードへIntelliJを再適用することは運用の前提にしない。

- 対象はruntimeのobject literal。property / shorthand / spread / methodを含む。
- nested objectも階層ごとに+4。object内のfunction / if等はその位置から通常の+2。
- 短い一行object、配列、object type / interface / class、destructuringは従来どおり。
- Align on valueを維持する。
- VueはScriptだけを調整し、Template / Styleはbyte一致を確認する。文字列内容も変更しない。
- 現在のコードと今後の新規作成に適用する。自動lint / Formatterの依存追加は行わない。

```ts
function example() {
  const options = {
      initial: 'server',
      nested:  {
          active: true,
      },
  }
  return options
}
```

共有の.editorconfigには基本indentとvalue整列を残し、objectの4 spacesはcoding-rulesをAuthorityとする旨を明記した。
coding-rules内のJS / TSの例とFixtureもこの方針へ揃えた。今後は記述・レビューで維持し、自動検査が必要になった時点でStylistic等を検討する。
今回の更新では、560個の複数行objectを含む145 filesを変更した。212 files全体で型・式・literalのAST一致、Vue Template / Styleのbyte一致、変更が各行の先頭空白だけであることを確認した。

| Check | 結果 |
| --- | --- |
| object propertyのindent監査 | 全560個で内側+4を確認 |
| `npm test` | 35 files / 588 tests 成功 |
| `node --test scripts/tests/*.test.mjs` | 23 tests 成功 |
| `npm run typecheck` | 成功 |
| `npm run build` | 成功 |
| `git diff --check` | 成功 |
| IntelliJ再整形 | 今回は実行していない。以後の通常運用にも含めない |

追加Commit / Pushは行っていない。


## 型リテラルも4-space indentの対象へ追加

続くユーザー指示により、値側のobject literalに加えて、TypeScriptの型リテラルのmemberも追加4 spacesとする。
definePropsの型引数、交差型内のobject型、nestedした型リテラルを対象にした。
これより前の「object typeは2 spaces」の記録は当時の範囲であり、現在の記述規約はcoding-rulesを参照する。

21個の複数行型リテラルを含む19 filesを、行頭の空白だけで調整した。
runtimeのobject literalは既に4 spacesであり、二重にindentを加えていない。
Template / Style / 文字列内容は変更していない。規約・Fixtureにも両方の例を追加した。
IntelliJは再実行していない。追加Commit / Pushも行っていない。
型・式・literalのAST一致、Vue Template / Styleのbyte一致、全変更が行頭空白だけであることを確認した。`npm run typecheck` / `git diff --check` は成功。型リテラル21個の内側+4の監査も成功。


## Stylisticを任意実行する運用へ更新

この設定はユーザー判断による暫定運用であり、最終確定した普遍的なルールではない。比較・使用感に応じて調整する。

続くユーザー指示により、Stylisticを導入し、今回の初期整形をIntelliJ → Stylisticの順で行った。
「Stylisticを追加せず手動のみ」とした以前の記録を、この運用で更新する。
今後の記述でもobject literal / 型リテラルの内側4を維持するが、毎回の実行は要求しない。
必要なときに手動記述より楽なら実行してよい。保存時実行、Git hook、CIは追加していない。

### 設定とコマンド

- 開発依存: ESLint 10.13.0、Stylistic 5.10.0、TypeScript parser 8.72.1、Vue parser 10.4.1。
- 既存lockfileにあったpackageのversion変更・削除はなく、必要な75 packageを追加した。
- `eslint.config.mjs` は `@stylistic/indent` 一つだけを有効にする。recommended presetは使用しない。
- 基本幅2 × `ObjectExpression: 2` = 内側4 spaces。`4`を指定すると8 spacesになる。
- `CallExpression.arguments` / function parameters / `MemberExpression` も倍率2として、既存の継続4を保つ。
- destructuring、indexed access type、concise arrow body、式・型のalignment等は除外指定で既存の配置を保つ。
- Vue parserはScriptの解析用。Template / CSSの規則、importの分割やbrace spacing、key spacingの規則は追加しない。
- 生成物、依存、cache、metrics出力は対象外。

```sh
# 必要なときだけ補正
npm run format:indent

# 変更せず確認
npm run format:indent:check

# 編集したファイルだけ補正する例
npx eslint app/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan.ts --fix
```

通常の新規作成・編集では記述規約を守ればよく、IntelliJの再実行も不要。
後日IntelliJで一括整形する場合は、最後にStylisticを実行してobject / 型リテラルの内側4を復元する。
除外した配置の自動検査や、あらゆるIntelliJ alignmentの完全な再現を、この一つのルールで保証するものではない。

### 今回の適用と補正

共有ソースとFixtureを新たにsnapshotし、コピー上の213 source files + 2 fixturesを、
個人設定・既存cacheを使わないIntelliJ環境で整形した。その後、CSSを除く214 filesへStylisticを適用した。
共有worktreeの各入力がsnapshot時点と一致することを確認してから反映し、実際のnpmコマンドも実行した。

Align on valueはコロン後の空白として維持する。改行したチェーンは、値の桁へのalignmentではなく
行頭からの継続4になる箇所がある。indexed access typeは既存のIntelliJ配置を維持した。

Formatter間の差として、Stylisticがproperty直後の値の開始位置を検査しない箇所と、
複数行commentの先頭だけを移動して内部の`*`を追従させない箇所があった。
今回は改行したproperty値の相対位置と、comment内部の字下げを補正した。
この補正後もStylisticの検査は成功し、任意コマンドの再実行で追加差分は生じなかった。
これらの配置は今後も記述・レビューで保つ。IntelliJで再び一括整形した場合は、この差にも注意する。

既存source / Fixtureの今回の差分は行頭空白のみ。型・式・文字列のAST一致、
Vue Template / StyleとCSSのbyte一致を確認した。
Fixtureと設定を含む複数行object 568個・型リテラル23個について、改行された各memberが閉じ波括弧の行頭より+4であることを監査し、相違は0件だった。
全体の整形差分は引き続き未stage / 未commit。HEADは `0fdcaa6` のままで、Pushも行っていない。

| Check | 結果 |
| --- | --- |
| `npm run format:indent` | 成功。検証済み候補から追加差分なし |
| `npm run format:indent:check` | 成功 |
| 既存source / FixtureのAST・Template / Style比較 | 意味の変更なし。今回の差分は行頭空白のみ |
| object / 型リテラルのmember indent監査 | 568 / 23個で相違0件（設定・Fixtureを含む） |
| `npm test` | 35 files / 588 tests 成功（HTTP suiteのlocalhost待受を許可して実行） |
| `node --test scripts/tests/*.test.mjs` | 23 tests 成功 |
| `npm run typecheck` | 成功 |
| `npm run build` | 成功 |
| `git diff --check` | 成功 |


## 暫定ルールの公開とmain同期

ユーザーの「一応暫定」という指定により、設定・記述規約を暫定運用として明記した。
公開前にmainが先行していたため、Botの通常公開条件を保つためにmain `66804e3` を同期した。
同期commitは `64fb020ab9d88435e63ef9244f1d52544604b115`。整形とは独立した二親commitで、main側の機能・運用文書の更新を保持する。
その後を設定・文書8 filesとコード整形に分けて公開する。上記588 tests等はmain同期前の検証記録であり、
同期後の最終candidateの検証結果・公開SHAはPR conversationに別途記録する。
