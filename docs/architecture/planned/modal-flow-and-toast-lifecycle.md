# Modal Flow and Cross-Page Toast Lifecycle（モーダルフローと画面横断通知）

> Status: Planned — 設計候補。Modal manager / Toast state / Command owner は未実装・未検証。
>
> 分岐のある Modal、画面をまたぐ Toast、送信中の close / navigation / reload を
> **異なる lifecycle** として設計するための論点をまとめる。
> この文書の候補を current Architecture Rule や既存機能の動作保証として扱わない。

関連する確定方針:
[CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、
[Presentation and UI](../04-presentation-and-ui.md)、
[Form Editing Lifecycle](form-editing-lifecycle.md)。

## Motivation（背景）

「モーダルを閉じる」「画面が切り替わる」「Command が完了する」「通知が消える」は
独立して起こり得る。これらを同じ `isOpen` / `isSubmitting` 等へまとめると、
再表示時の古い入力・分岐状態、遅れて到着した completion、通知の欠落や重複が起きやすい。

特に完全リロード中に送信された Command は、**ブラウザーが結果を受け取らなくても
サーバー側では成功している可能性がある**。Modal state の永続化だけでは解決できない。

## Responsibility boundaries（責務の候補）

| Concern | Natural owner / boundary | 責務 |
| --- | --- | --- |
| Modal flow | Page / PageModel の local UI state を第一候補 | open / close、表示ステップ、分岐、入力の初期化・破棄 |
| Modal rendering / host | `app/ui/` の Component / Widget / app-root overlay | Dialog の表示、重なり、focus、keyboard、scroll lock 等の具体 UI |
| Application Operation | CommandUseCase → CommandExecution | 送信、各 invocation の完了、aggregate pending と latest snapshot |
| Completion reaction | 適切な寿命を持つ watcher / coordination owner | close、toast、navigation、related Query refresh 等の命令的 UI 操作 |
| Cross-page toast | `app/stores/` の app-wide notification state が候補 | SPA の Page 変更に左右されない通知の表示状態と寿命 |
| Toast rendering | app-root Toast host / Widget が候補 | アクセシブルな表示、通知順、ユーザー操作、消去 |
| Reload 後の整合 | Query / Server-side contract | 保存結果の再照会、必要なら冪等性・operation status の照会 |

単に共通 Dialog component が必要という理由だけで、すべての Modal flow と Form を
Global Store に集約しない。Context 固有の UI 表現・編集上の意味は Context Presentation、
Page 固有の orchestration は Page / PageModel、アプリ全体で共有する通知は app-wide Store
という既存の ownership を尊重する。

`ModalManager` / `ToastManager` / generic Workflow engine 等を先行作成しない。

## Branching Modal flow（分岐のある操作）

Modal に複数の画面・分岐がある場合、複数 boolean の組み合わせよりも
**有効なステップと遷移を明示する状態表現**を候補にする。

```text
Closed
  └─ open → Confirm
               ├─ cancel → Closed
               ├─ more information required → Details
               │                              ├─ back → Confirm
               │                              └─ submit → Command.execute(...)
               └─ submit → Command.execute(...)

Command completion
  → execution-specific result / event
  → policy に従って close / toast / navigation / refresh
```

`Closed` / `Confirm` / `Details` は概念例であり、特定 Domain の確定した状態ではない。
具体 Slice に状態名が必要になれば Named Constant Set、あるいは payload を含む
discriminated union 等で、不可能な状態を表現しにくい設計を検討する。

- `step` は「現在どの UI を見せるか」。`CommandExecution.pending` の mirror ではない。
- 再度 open した際に previous step / temporary input / error を引き継ぐかは明示的に決める。
  **初期案は、明示的な resume requirement がなければ新しい flow state へ reset**。
- `close()` は Modal の表示 / flow state の操作。**Command cancellation を暗黙に意味しない**。
- branch transition、form replacement、confirm-before-discard は UI purpose に応じて定義し、
  Application / Domain の invariant と混同しない。
- Dialog 表示の owner は focus trap / return focus / Escape / backdrop / scroll lock /
  `aria-modal` 等の keyboard・accessibility semantics を検証する。

## Three different lifecycles（異なる寿命）

| Event | Page-local Modal / Form | Command / communication | App-wide Toast |
| --- | --- | --- | --- |
| Modal close | 方針に応じて閉じる・reset | 明示的な cancellation がなければ独立 | 既に追加された通知は独立 |
| SPA navigation | owner が破棄されれば通常終了 | JavaScript runtime は継続するが、完了観測・通信の継続は owner / transport に依存 | app scope が生きていれば維持できる |
| Full browser reload | 旧 runtime の local state は失われる | client の Promise / watcher / completion 追跡は失われる。server 実行結果は不明になり得る | 初期案は新しい runtime で空の通知状態 |
| Tab close | UI は消滅 | server が処理済み・処理中の可能性がある | 通知は表示されない |

SPA navigation を「通信が必ずキャンセルされる」または「完了が必ず通知される」とは決めつけない。
full reload を「server operation が取り消された」と解釈しない。

### Reload during a Command（送信中に完全リロードした場合）

```text
Modal submits Command
→ HTTP request dispatched
→ user reloads / closes tab
→ old client runtime and CommandExecution disappear
→ request may have reached server
→ server may complete successfully even without a client response
→ new page initializes fresh UI state
→ authoritative Query re-fetch to reconcile
```

Client が completion を観測できなかった場合は **outcome unknown** であって、
成功とも失敗とも推定しない。古い Modal pending や「保存成功」Toast を無条件で復元しない。

**リロード後の一度の Query 再取得は、旧 invocation の terminal outcome の証明ではない。**
新 runtime の Query が取得した時点では旧 Command が server でまだ処理中であり、
その Query response の後に旧 Command が commit する順序もあり得る。
Query はその取得時点の server state の観測であり、過去の Command の成否確定とは区別する。
結果が変わっていないことだけを根拠に旧送信の失敗を断定したり、
非冪等な操作を自動再送したりしない。

重複実行が問題になる operation なら server-side idempotency key、version check、
operation ID / status endpoint 等を **具体的な Server contract** として検討する。
client-side の `clear()`、Abort、画面遷移制御、Toast 永続化は server-side rollback や
at-most-once execution の保証にはならない。すべての Command にこれらを先行導入しない。

Nuxt SSR で通知・Modal の共有 state を構成する場合も request ごとの独立性を保ち、
user A の state が user B へ漏れる module-scope singleton を作らない。

## Command completion and Modal lifetime（完了通知の寿命）

既存 CommandExecution semantics を変更しない。

```text
completion       → invocation-specific event (each invocation once)
data / error     → latest completed result snapshot
status / pending → aggregate execution lifecycle
clear()          → display state reset; no cancellation / suppression
```

Modal が閉じた後に同一 Command の completion が来る可能性は許容する。
その completion で **現在開いている別の Modal flow を誤って閉じる**ことを防ぐため、
必要なら flow identity / current ownership を明示する。ただし必要性がない段階で
revision gate や「古い invocation の完了を無効化する」仕組みを Execution に加えない。

`watchCommandExecution` は close、toast、navigation、Query refresh 等の
imperative reaction を扱い、Command output を declarative 表示用の別 `ref` へ mirror しない。
Modal を開いている間に出す data / error は Execution State から必要な形へ導出する。

### Reopened flow and old result snapshot（再 open と旧結果の混入）

close reaction だけを current flow identity で guard しても、**表示用 result の分離は保証されない**。
`CommandExecution.data / error` は current flow の結果ではなく、同じ Execution の
**最後に完了した invocation の snapshot** である。

```text
flow A: Command pending → Modal close
flow B: new Modal open, same CommandExecution を参照
flow A: failure completion
→ shared error snapshot に A の失敗が反映
→ B が error をそのまま表示すると A の結果が混入
```

`clear()` は表示 snapshot の reset であり、A の request / completion を無効化しない。
B の open 時に `clear()` しても、後で A が完了すれば shared snapshot は再更新される。

**具体的な候補**は、独立した Modal flow ごとに Execution instance を分け、
flow B の declarative UI は B が所有する Execution State だけを表示する方法。
ただし、flow A を閉じた後も A の完了を Toast / Query refresh 等へ接続するなら、
その Execution / completion reaction の owner は A の表示 lifetime より長く生存する必要がある。
分離しただけで Page 破棄後の通知を保証するわけではない。

同じ Execution を複数 flow で共有する requirement がある場合は、invocation と
flow の対応付けを明示的に検討する。現行 `CommandExecution.completion` /
`watchCommandExecution` は **公開 invocation ID を持たない**ため、
既存 API だけで各 snapshot を flow identity に安全に分類できるとは想定しない。
この問題を理由に旧 invocation の completion を捨てたり、Execution に
client-side revision gate を先行追加したりしない。

### Page transition during submission（送信中の画面遷移）

**App-wide Toast Store があるだけでは、Page の破棄後に発生した completion を
必ず拾えるわけではない。** 送信中に Page が破棄され、watcher が dispose されれば
callback が届かない可能性がある。

必要な UX guarantee に応じて次の選択肢を検討する。

A. Page-scoped execution / reaction とし、処理中の離脱を制限・確認する。
B. 離脱は許すが、Page が存在する間の completion だけ通知対象とする。
C. 離脱後も completion を通知する要件があれば、Command execution / completion reaction
   の owner を Page より長い **明示的な scope** に置く。

C はアプリ全体へすべての Command を移すという意味ではない。
Request / Operation ごとの所有権・cleanup・通知範囲が説明できるときだけ抽出する。
遅延完了時の toast が現在の画面に対して不適切にならないかも方針を決める。

## Cross-page Toast（画面横断通知）

**初期候補: Toast は App-wide で、同一 SPA runtime 内の Page navigation 後も表示を維持。**
完全リロード後の自動復元は要求しない。必要なら別途明示的な要件と情報源を持つ。

```text
Command / Query lifecycle
→ imperative UI reaction (watcher / coordinator)
→ app-wide notification state
→ app-root Toast host
```

ここで app-wide なのは **notification state とその表示 owner**。
各 Application Operation の completion を確実に捕捉する owner とは別の決定である。

Toast は Execution の `data / error / status` のコピーではなく、
「ユーザーへどの内容を・どの期間表示するか」という独立した UI-purpose state。
すでに表示された成功 Toast を SPA navigation によって消す必要はない。
ただし、処理結果の確認が必要な failure は Toast の短い表示だけに依存せず、
Page 内の継続的な error / recovery UI も検討する。

候補となる論点: 同時通知の queue / ordering、同一メッセージの重複抑止、
自動消去とユーザーによる dismiss、表示時間、画面読み上げ、
個人情報・認証情報・内部 Error を通知へ載せない方針。
どれも実際の UX requirement が出るまで API 化しない。

## Candidate Vertical Slice / tests（検証候補）

具体的な Command を1つ選び、単純な確認 → 追加情報入力へ分岐し得る Modal と、
成功 / 失敗 Toast で責務を検証する。仮の Domain operation を先に追加して
generic Modal framework の設計根拠にしない。

検証したい振る舞い:

1. Modal の分岐・back・cancel・再 open で古い step / form が意図せず残らない。
2. pending / error / data は CommandExecution の state を参照し、Modal 固有の mirror を作らない。
3. flow A の pending 中に close → flow B を open → A が完了した場合、B の close / step だけでなく、
   B の表示用 `data / error` に A の結果が混入しない。B open 時の `clear()` だけでは防げないことも検証する。
4. flow ごとに Execution を分ける場合も、A の完了を通知する reaction の寿命と責務を明示する。
5. App-wide Toast が同一 SPA runtime の navigation 前後で意図どおり表示される。
6. Page の unmount 後の completion notification が、採用した owner scope の contract と一致する。
7. Browser reload で古い Modal / Toast を不適切に復元せず、新しい Query が観測した状態を表示する。
8. 旧 Command が未完了の間にリロード後の Query が先に成功し、その後旧 Command が commit
   する順序を検証する。単発 Query から terminal outcome を誤認して再送しない。
9. 実ブラウザーで keyboard / focus / overlay / SSR hydration と遷移・reload を確認する。

## Open decisions（実装前に決めること）

- 送信中の close / Escape / backdrop click / SPA navigation を許すか。閉じられるときでも
  Command は独立継続とするか、UI に確認を挟むか。
- Modal 再 open を新規 flow とするか、未完了入力を resume させるか。
- 旧 flow の completion が新 flow の表示用 `data / error` に混入しないよう、
  flow ごとに Execution を分離するか。共有する必要があるならどの operation-level contract で対応付けるか。
- Modal を閉じた後の success / failure をどこへ通知するか（toast、inline UI、両方）。
- 送信中に Page を離れた後も completion を通知する保証が必要か。
  必要な場合、その Execution / reaction を誰が、どの scope で所有するか。
- Toast の queue / duplicate / expiration / accessibility と reload 時の初期化方針。
- 結果不明の操作で、単発 Query による現在状態の観測で十分か、server-side idempotency /
  operation status による旧 invocation の結果確定まで必要な具体要件があるか。
- 一般化が必要になるだけの複数 Modal / Operation が成立するか。

## Implementation policy（実装上の留意点）

まず1つの Vertical Slice で上記の lifecycle / ownership を検証し、
実証された責務だけを既存の `app/ui/`、`app/stores/`、Context Presentation、
Page / PageModel へ配置する。必要になった場合のみ UI interaction の Named Concept を抽出する。
`QueryExecution` / `CommandExecution` の semantics や Context / Kernel / Capability 境界を
Modal 用の対称 API に合わせて変更しない。
