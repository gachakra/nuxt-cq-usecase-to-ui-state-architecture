# Date / Time Value Concepts — CalendarDate と Instant

> **Status: Proposal / Planned（2026-11-28）**
>
> 日付・時刻の意味を型で明示するための検討記録。型・配置・依存ライブラリ・Compiler Option の採用決定ではない。PR #115 のレビュー済み実装を変更せず、独立した後続 Slice とする。

## 1. 背景

PR #115 の帰着日任意化では、Domain / Application の startDate は string、endDate は必須キー string | undefined、Form は空文字、HTTP / Store は必須 nullable end_date として実装した。TemporalStatus の分類は時刻を持たない予定日と、呼び出し側が選ぶ基準日から導出する。東京暦日の選択は UI 側、実際の旅行の進行は別 Concept である。#115 は Merge 済み。日付型・Temporal・Compiler Option の採用は未決のまま。着手時に最新 main と正式契約を確認する。

既存 DateTimes.isValidYmd は Gregorian calendar の実在日、0001–9999 年、固定幅、閏年を検証する。TravelPlanTitle / TravelPlanId は既に branded string と companion operation を利用している。一般的な string だけでは、検証済み暦日と未検証の入力文字列、時点、任意の日付表記を区別できない。

## 2. 値の意味を分ける

| Concept 候補 | 意味 | 用途候補 |
| --- | --- | --- |
| CalendarDate | 時刻・Timezone を持たない暦日 | startDate / endDate / TemporalStatus の基準日 |
| Instant | 世界共通の時間軸上の一つの時点 | createdAt / updatedAt / archivedAt / departedAt / visitedAt 等、実際の時点が必要な場合 |
| LocalDateTime / PlainDateTime | Timezone をまだ決めていない日付と時刻 | 現地予定時刻等 |
| ZonedDateTime | Timezone と結びついた日付・時刻・時点 | 現地時刻と地域の時刻規則を保持する必要がある場合 |

CalendarDate は利用環境の Timezone で別の暦日へ変換しない。Instant は表示 Timezone によって表記が変わっても同じ時点である。JavaScript Date は時点の表現であり、暦日そのものとして扱わない。UTC midnight を使う既存変換は計算・表示の手段であり、予定日に実際の UTC 時刻があることを意味しない。

## 3. CalendarDate の表現と命名

第一候補は CalendarDate（意味を表す名称）。PlainDate / LocalDate / IsoDate / YmdDate / DateOnly 等も比較する。YMD は年月日の並びを示すが区切りや暦体系・年範囲までは規定しない。canonical text YYYY-MM-DD は ISO 8601 calendar date の extended format（RFC 3339 の full-date に相当）と説明できる。ISO 8601 全体を受理する契約とはしない。

候補 A: CalendarDate = branded string。実行時は canonical text を保持し、CalendarDate.parse / isValid / compare / addDays 等の Concept-owned operations を必要に応じて提供する。brand を付ける地点は検証済み境界に限定する。既存 DateTimes の検証を再利用し、同じ invariant を二重実装しない。

候補 B: Temporal.PlainDate。時刻・Timezone を持たない immutable な暦日型で、日付演算が自然。native 対応状況と対象 Browser / Node / Nuxt / Nitro の実環境、polyfill と bundle cost、JSON / Nuxt payload serialization・復元・hydration、既存の厳密な canonical text / 年範囲との整合を確認する。JSON 文字列化できることと、型・prototype を復元できることを区別する。

候補 C: 公開契約を branded string とし、必要な演算の内部実装に Temporal.PlainDate を利用する。公開 Concept と演算手段を独立させる。現時点で Temporal の採用や polyfill を必須にしない。

## 4. Ownership と Boundary

汎用的な暦日 invariant を表すなら app/support/DateTime/CalendarDate.ts を第一候補とする。Instant 等も同様に要件が生じた時点で検討する。特定 Context の業務規則を Support に入れず、TravelPlan の日付順序・期間分類・帰着日任意は TravelPlan が所有する。DateTimes は domain-agnostic utility、UI Formatter / 基準日選択は Presentation / UI の責務を維持する。

| Boundary | CalendarDate の候補 |
| --- | --- |
| HTML Form | string（空欄・編集中の未検証入力を扱う） |
| Domain / Application | CalendarDate / undefined |
| HTTP DTO | canonical string / null（契約に応じてキー requiredness を別途規定） |
| Persistence | DATE 型または現行 Store の canonical string / null |
| UI display | 表示用 string |

具体的には startDate: CalendarDate、endDate: CalendarDate | undefined（必須キー）、TravelPlanStatus.Temporal.from(plan, today: CalendarDate) を小さい Slice で検討する。Mapper / Form conversion / UseCase / Zod schema / server validation / seed / nested Budget response / SSR payload の各 boundary を確認し、未検証の as cast で型を偽装しない。DB 型・HTTP representation・timezone policy を無関係に変更しない。Instant の内部表現（canonical UTC string、epoch、Temporal.Instant 等）、precision、offset の受理、比較、serialization は実要件により決定する。

## 5. TypeScript Value Semantics との関連

既存 [API Value Semantics](api-value-semantics.md) と Topics Inventory の exactOptionalPropertyTypes 検討に接続する。CalendarDate 型の導入と Compiler Option 有効化は別の変更であり、一方を理由に他方を自動採用しない。

strictNullChecks + exactOptionalPropertyTypes によって、field?: T（省略可・明示 undefined 不可）、field: T | undefined（キー必須・値なし可）、field?: T | undefined（双方可）を区別できる。キーの必須性そのものは optional modifier の有無で決まり、exactOptionalPropertyTypes は宣言を一律強制する Option ではない。型検査は runtime の own property / JSON serialization の保証ではない。

## 6. 検証・非目標

- 既存 DateTimes と #115 の実装契約を起点に、型契約・parse・invalid inputs・年境界・閏年・日付順序・Timezone 非依存・未定の帰着日・SSR/hydration・日付変更を検証する。
- Date からの変換で暦日と時点を混同しない。実際の UI / Mapper / API / Store を含む Vertical Slice で採用価値を確認する。
- 全 date/time field の一括 rename・汎用 DateTime framework・Temporal polyfill の先行導入・Archive / Journey の先行実装はしない。Archive / Restore、TravelJourney、記録日時が必要になった際に Instant の具体的な意味を再検討する。
- 現行正式仕様・Compiler Option・実装はこの Planned 更新では変更しない。

参照: [PR #115](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/115)、[API Value Semantics](api-value-semantics.md)、[Topics Inventory](topics-inventory.md)。
