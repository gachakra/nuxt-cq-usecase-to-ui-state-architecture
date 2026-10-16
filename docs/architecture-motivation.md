# Architecture Motivation（設計の背景）

この文書は、この Repository の Architecture が何を解決しようとしているのかを、人間向けに説明する。

詳細な実装規約は `AGENTS.md` と `docs/agent/` を参照すること。

## Short version（要約）

この Architecture には、大きく3つの実務上の動機がある。

```text
1. Meaningful Structure / Ownership (意味と責務に沿った整理)
   → 通信、送受信データの型、業務処理、UI 用データや UI の処理を
     「何のためのコードか」が分かる場所へ整理する

2. Query / Command Execution Semantics (取得 / 状態変更ごとの実行特性)
   → データ取得と状態変更では cache / reuse / execution lifecycle が異なるため、
     それぞれに適した実行方式を使う

3. Consistent UI Programming Model (UI から見た一貫した扱い方)
   → 実行方式は違っても、取得データ・通信や処理のエラー・実行中状態などを
     Reactive Execution State として UI から一貫して扱う
```

一言でまとめると、

> **然るべき場所で然るべきことを行い、それらを UI と淀みなく接続する。**

ことを目指す。

## 1. Meaningful Structure / Ownership（意味と責務に沿った構造）

第一の動機は、Communication / Transport (通信や外部とのデータのやり取り)、その Request / Response 型、取得・更新等の処理、UI 用データ、UI の連携処理 が Page / Component 周辺へ無秩序に散らばる状態を避けることである。

避けたい状態の一例:

```text
Page / Component (画面 / UI 部品)
├─ HTTP Communication (HTTP 通信)
├─ Request / Response Types (送受信データの型)
├─ Application Processing (取得・更新など画面から呼び出す処理)
├─ Data Conversion (データ変換)
├─ Loading / Error Handling (読込中 / 通信・処理エラーの扱い)
├─ Page Orchestration (ページ単位の処理をまとめるオーケストレーション)
├─ View Data (画面用途に合わせたデータ)
├─ Widget Logic (再利用可能な機能単位 UI の処理)
└─ Rendering / Interaction (表示 / ユーザー操作)
```

このような構造では、似た通信処理や型定義が複数箇所へ増えやすく、どれが正しい定義なのか分かりにくくなる。また transport shape の変更が UI まで直接波及しやすく、変更時に確認すべき範囲も広がる。

この Architecture では、HTTP、Request / Response DTO、通信スキーマ、parse、マッピング 等を UI から分離し、必要に応じて Infrastructure / Repository 境界 の背後へ閉じ込める。

```text
UI (画面)
→ UseCase / Application Operation (取得・更新など画面から呼び出す処理)
→ Domain / Repository Boundary (業務上の意味と通信・保存処理の境界)
→ Infrastructure (HTTP 通信や外部サービスとの接続処理)
→ Communication / Transport (通信 / 外部とのデータのやり取り)
```

UI は endpoint や HTTP response shape ではなく、UseCase と UI に必要な representation を中心に扱う。

### Semantic ownership（意味に基づく責務配置）

ファイル配置も、単なる 技術カテゴリ ではなく「何の意味を持つコードか」を先に表現する。

```text
Context
(同じ意味・概念を共有する業務や機能を、ひとつの領域としてまとめる境界)

└─ Kernel
   (その Context の中で、それ以上意味のある単位へ分けにくい中核)

   └─ Domain
      (その機能の概念的な核となる、業務上の意味・データ・ルール)
```

Context 内では、必要な 責務 に応じて次のような場所を使う。

```text
providers/        # Dependency Provision (依存関係の提供)
usecases/         # Application Operations (取得・更新など画面から呼び出す処理)
domain/           # Domain (概念的な核となる業務上の意味・データ・ルール)
infrastructure/   # External Integration (HTTP 通信や外部サービスとの接続処理)
presentation/     # UI Adaptation (UI 用データモデルやリアクティブ状態への適応)
```

代表的な用語は、この Repository では次の意味で使う。

```text
Context
(同じ意味・概念を共有する業務や機能を、ひとつの領域としてまとめる境界)

Domain
(その機能の概念的な核となる、業務上の意味・データ・ルール)

Repository
(業務側から通信や保存方法の詳細を隠すための窓口)

Infrastructure
(HTTP 通信や外部サービスとの接続など、外部とのやり取りを担う処理)

Mapper
(通信・保存形式と、内部で扱う業務データを相互変換する処理)

Presentation
(UI で必要なデータモデルと、それらへ適応する処理を所有する領域)

Presenter
(Application / Domain 側のデータや状態を、
 UI が扱いやすいデータモデルやリアクティブ状態へ適応する処理。
 単純な純粋変換だけなら ViewModel / Converter が担当する)

ViewModel
(画面の用途に合わせたデータモデル。フォームや一覧項目など)

PageModel
(ページ単位の処理をまとめるオーケストレーション)

Widget
(複数の UI 部品を組み合わせた、再利用可能な機能単位)
```

UI 側も Page / Widget / Component / ViewModel / PageModel 等を、それぞれの責務が実際に存在する場合に使い分ける。

```text
UI (画面)
├─ Pages (ページ)
│  └─ PageModel (ページ単位の処理をまとめるオーケストレーション。必要な場合のみ)
├─ Widgets (複数の UI 部品を組み合わせた、再利用可能な機能単位)
└─ Components (より小さな再利用可能 UI 部品)

Context Presentation (機能領域ごとの UI 向け表現)
├─ ViewModels (フォームや一覧項目など、画面用途に合わせたデータモデル)
└─ Presenters (Application / Domain 側から UI 用データ・状態への適応)
```

重要なのは、これらをすべての機能へ同じ形で要求する 必須の雛形 にしないことである。

一方で、Context / Framework / Support / UI や代表的な責務配置のような大枠まで、すべて 具体実装が現れるまで未構造化にしておくことを目的にはしない。大枠の境界 / 責務の所在 が適切に分かれていれば、プロジェクト開始時からある程度構造化しておくことで 配置の迷いを減らし、一貫性や発見しやすさを高められる。

その大枠の中で、Domain Object、Repository、Mapper、Presenter、ViewModel、PageModel、Widget、Capability 等を各機能へどこまで導入するかは柔軟に選択する。直接的な実装で十分なら省略してよく、責務が明確で初期構造として用意する価値があるなら、複雑化するまで導入を待つ必要もない。

この柔軟性は、小規模用と大規模用で別々の Architecture を持つためのものではない。同じ 境界 / 責務の所在 の分類体系の上で、小さい機能では責務をまとめ、大きくなれば必要な責務だけを分けていく。ミニマルな構成から始めることも、ある程度構造化された状態から始めることも選べるが、規模が変わっても「何がどこに属するか」という判断軸は維持する。

目的は Layer やファイル数 を増減させること自体ではなく、**大枠の責務に明確な責務の所在 / 境界 を与え、その内側では機能ごとに自然な粒度を選びながら成長できること**である。

## 2. Query / Command Execution Semantics（クエリ / コマンドの実行特性）

第二の動機は、Query (データ取得) と Command (作成・更新・削除などの状態変更) では、非同期処理の ライフサイクル上の意味 が異なることである。

Query は現在の取得結果を UI から再利用する処理であり、次の特性 と自然に結びつく。

```text
Keyed Data Reuse (キーによる取得結果の再利用)
SSR Execution (サーバー側での初期取得)
Payload Hydration (取得済みデータのクライアント引き継ぎ)
Deduplication (同じ取得処理の重複抑制)
Refresh / Revalidation (再取得 / 再検証)
```

Nuxt では、この ライフサイクル に AsyncData が適している。

```text
QueryUseCase (データ取得の UseCase)
→ QueryExecution (取得処理の実行状態)
→ Nuxt AsyncData
→ Reactive Execution State (取得データ・通信や処理のエラー・実行状態)
```

一方 Command は状態変更を要求する処理であり、過去の結果の存在より invocation 自体に意味がある。

```text
Command Invocation (状態変更処理の呼び出し)
→ Pending (実行中)
→ CommandUseCase Execution (状態変更 UseCase の実行)
→ Success / Failure (成功 / 失敗)
```

過去に同じ結果が存在することを理由に、新しい Command invocation が省略されてはならない。

そのため Command へ Query 用の キャッシュ / payload 再利用 / 再取得の特性 を持ち込まず、AsyncData を流用しない。

```text
Query (データ取得)
→ Read-oriented Lifecycle (取得結果の再利用を前提とするライフサイクル)

Command (作成・更新・削除などの状態変更)
→ Operation-oriented Lifecycle (呼び出し自体に意味があるライフサイクル)
```

これは完全な CQRS-style read model / write model separation を要求するものではない。

同じ Domain Object / Repository を Query / Command が利用して自然な場合は共有してよい。UseCase 境界 で CQ を分けることで、将来本当に read / write の責務が分岐した場合に独立して発展させやすくなるが、それは副次的な拡張性とする。

## 3. Consistent UI Programming Model（UI から見た一貫したプログラミングモデル）

第三の動機は、Query / Command の execution ライフサイクル が異なっても、UI が非同期 UseCase を扱う 扱い方 まで不必要に分断しないことである。

Query では AsyncData により取得データ、通信や処理のエラー、実行状態を Reactive State として扱えるのに、Command になった途端に Page / Component ごとに `try/catch`、loading flag、error ref を再実装する構造は避ける。

```text
Avoid (避ける構造):

QueryUseCase (データ取得の UseCase)
→ AsyncData
→ Reactive State (取得データ・通信や処理のエラー・実行状態)
→ 宣言的 UI (状態に応じて表示を決める UI)

CommandUseCase (状態変更の UseCase)
→ Promise
→ try/catch
→ Ad-hoc Refs (その場ごとの実行中・エラー用 ref)
→ Imperative State Management (画面ごとの命令的な状態管理)
```

基本形:

```text
QueryUseCase (データ取得の UseCase)
→ QueryExecution (取得処理の実行状態)
→ Reactive Execution State (取得データ・通信や処理のエラー・実行状態)

CommandUseCase (状態変更の UseCase)
→ CommandExecution (状態変更処理の実行状態)
→ Reactive Execution State (処理結果・通信や処理のエラー・実行状態)

→ 宣言的 UI (状態に応じて表示を決める UI)
```

Query / Command は backing 仕組み を無理に共通化しない。その代わり、UI へ公開する 語彙 を可能な範囲で揃える。

```text
data       # Result Data (取得データ / 処理結果)
error      # Communication / Application Error (通信・処理エラー)
status     # Execution Status (実行状態)
isPending  # In Progress (実行中かどうか)
execute    # Execute (実行)
clear      # Clear (実行状態のクリア)
refresh    # Refresh (再取得。Query 固有)
```

UI はこれらを Execution State から declarative に利用する。

```text
Execution State (取得データ・通信や処理のエラー・実行状態)
→ computed / template (算出値 / テンプレート)
→ 宣言的 UI (状態に応じて表示を決める UI)
```

一方、Query state の変化や Command の呼び出し完了に対して 命令的な操作 が必要な場合だけ `watchQueryExecution` / `watchCommandExecution` を使う。

```text
Navigation (画面遷移)
Focus (フォーカス)
Scroll (スクロール)
Modal Close (モーダルを閉じる)
Feedback (ユーザーへのメッセージ表示)
Related Query Refresh (関連する取得データの再取得)
Form Synchronization (フォームへのデータ同期)
```

つまり、

> **Query / Command の 実行特性 は正しく分ける。しかし、UI が UseCase を扱う 語彙 は一貫させる。**

という方針を取る。

## Presentation adaptation and state（プレゼンテーションへの適応と状態）

Presentation では「リアクティブかどうか」を ファイル配置 の第一基準にしない。

例えば `useAsXxxForm` は、Application / Domain / Query 側のデータを reactive な `XxxForm` へ適応する Presenter として扱える。

```text
Query / Domain Data (取得した業務データ)
→ Presenter / useAsXxxForm (UI 向けリアクティブ状態への適応)
→ XxxForm ViewModel (フォーム用途のデータモデル)
```

純粋な変換 は、その ViewModel に自然に属する標準変換なら ViewModel 自身が持ち、独立した変換責務になる場合は `presentation/converters/` へ分離する。

```text
XxxForm.fromXxx(...)
= ViewModel-owned Pure Conversion (ViewModel 自身が持つ標準変換)

presentation/converters/
= Independent Pure Conversion (独立した責務を持つ純粋変換)

presentation/presenters/
= UI Adaptation (UI 用データやリアクティブ状態への適応)
```

`presentation/states/` 自体は禁止しない。ただし、単に `ref` / `reactive` を使うことや、Form が reactive であることを理由に使用しない。

独立した Presentation State として 同一性 / ライフサイクル / 共有規則 を説明できる場合にのみ導入する。

候補になり得る例:

```text
Context-specific Navigation Selection
(同じ機能領域の複数 UI で共有するナビゲーション選択状態)

Comparison State
(複数の画面や Widget で共有する比較対象の選択状態)

Reusable Interaction Mode
(機能領域内で共有する表示・操作モード)
```

ただし、application 全体の navigation / sidebar / drawer 等は Context Presentation State ではなく `app/stores/` の 責務の所在 を検討する。

サーバーから取得する menu / selectable options 等も、「サーバー由来だから State」にはしない。

```text
Server Data (サーバーから取得するメニュー・選択肢データ)
→ QueryExecution (取得 lifecycle を管理)
→ ViewModel (UI 用のメニュー・選択肢データモデル。必要な場合)
→ Presenter (UI 用データやリアクティブ状態への適応。必要な場合)
```

名前付き Presentation State が別途必要かどうかは、その取得データとは独立した 同一性 / ライフサイクル / 共有規則 が存在するかで判断する。

## Overall principle（全体原則）

3つの動機をまとめると、この Architecture が目指すのは、

> **通信 / Transport とその型定義を UI から分離し、意味と責務に応じた 責務の所在 / 境界 を作り、UseCase を適切な Query / Command のライフサイクル で実行し、Reactive Execution State を介して 宣言的 UI へ淀みなく接続すること。**

である。
