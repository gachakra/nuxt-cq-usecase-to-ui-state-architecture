# TravelPlanner Context, TravelPlan Content/Form, and Full-Edit HTTP Contracts

> **Document role: original design handoff.** Local implementation and verification results are recorded in [Implementation Notes](../implementation-notes.md#travelplanner--contentform--http-operationpr-41). This document captures the architecture decisions and follow-ups from [PR #39](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39). It is a durable implementation and review checklist, not a claim that the new structure/API is already present.
>
> **Prerequisite:** Finish and merge PR #39 (UUID v7 / seeded plans / Create / List) **before modifying runtime code for this PR**. This draft starts from the pre-#39 `main` only to publish the handoff without including unmerged #39 runtime changes. Before development, reconcile the working branch with **the then-current `main` containing #39** and verify the diff is restricted to this task. Do not implement against the old demo-only baseline.

## 1. Background, motivation, source discussions

#39 implemented a working vertical slice; that implementation exposed responsibility and naming inconsistencies and a mixed HTTP PATCH contract. Preserve its behavior while clarifying the architecture in two deliberately separate workstreams:

- **A. Context / Server ownership and naming** — primarily structure, imports, runtime dependency boundaries.
- **B. Domain / Application / Presentation representation and HTTP operation semantics** — behavior and contracts, including PUT.

Relevant discussion and decisions:
- [Dev inventory / Server ownership](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6339814504).
- [Dev inventory / Domain, Form, Input, operations](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6339862802) (including appended Form/Input comparison).
- [Reviewer Server feedback](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6340663980).
- [Reviewer representations feedback](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6340674619).
- [Architect decision ① / Context and Server](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6340901200).
- [Architect decision ② / Domain, Form, Input, PUT](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6340902046).
- [Reviewer final PUT / POST caveats](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6341609208).
- [Architect scope split: #39 vs follow-up](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/39#issuecomment-6342272109).
- The **final name selected after these comments** is **`TravelPlanContentForm`**, rather than the earlier `TravelPlanForm` first choice. Do not overlook this later decision.

This repository is a **sample architecture and a reference for future implementations**. The concrete `TravelPlan.merge()` operation may be retained as a worked Domain example even though it is not yet a production UseCase dependency.

**Source of Truth**: `AGENTS.md`, `docs/agent/`, `docs/architecture-specification.md` and confirmed Architecture rules. The approach remains **Imperative CQ UseCases → Reactive Execution State → Declarative UI**. Never flatten `Context/kernel/capabilities/shared` into a generic top-level Clean Architecture tree.

## 2. Workstream A — Context identity and Server organization

### Context naming is an architecture decision, not just directory cleanup

**`TravelPlanner` is the application Context**. `TravelPlan` is its Kernel. Do not continue to treat `Travel` as the Context name or `TravelPlan` as an independent top-level Context.

Target Client ownership:

```text
app/contexts/
├─ TravelPlanner/
│  ├─ kernel/
│  │  └─ TravelPlan/
│  ├─ capabilities/        # only when actual cross-kernel capability exists
│  └─ shared/              # only where actual context-shared responsibility exists
├─ Auth/                   # future example; do not create now
└─ Analytics/              # future example; do not create now
```

Rename existing `app/contexts/Travel/**` and update **every explicit import, provider reference, test, configuration, JSDoc, Architecture example and README reference**. Keep the `TravelPlan` Entity/Kernel name, `/travel-plans` routes, API URLs, UseCase operations and UI meaning. Do not instantiate `Auth`, `Analytics` or empty structural directories just to mirror the diagram.

### Server structure remains intentionally flatter

```text
server/
├─ api/travel-plans/           # thin Nuxt/Nitro/H3 route entrypoints
└─ contexts/
   └─ TravelPlanner/
      ├─ persistence/
      │  ├─ TravelPlanStore.ts
      │  ├─ StoredTravelPlan.ts
      │  └─ StoredTravelPlanStatus.ts
      ├─ seeds/
      │  └─ TravelPlanSeeds.ts
      └─ http/
         ├─ schemas/
         ├─ getTravelPlanRouteId.ts
         ├─ assertTravelPlanCollectionPath.ts
         ├─ TravelPlanHttpErrorCode.ts
         └─ createTracedHttpError.ts
```

Move TravelPlan-owned modules out of generic `server/utils/` and `server/schemas/` into these real owners. Nuxt auto-import conventions are **not** an ownership rationale: preserve explicit imports. Server is a small prototype; do not prebuild `kernel/`, `capabilities/` or a full parallel Client Layer tree. If independent Server-side Kernel/Capability responsibilities arise later, revisit structure then. Keep `server/api/` thin and declarative.

`TravelPlanSeeds` is **fixed seed data**, not a seed execution service: no `Seeder` class/framework. Preserve five stable canonical UUID v7 IDs and the process-local Map/defensive-copy contract. Cross-runtime `shared/demo/TravelPlanDemoIds` holds **only immutable ID metadata**; do not share the mutable Store or full seed records with the Client.

### HTTP schemas, persistence and support

- Keep independent **Server ingress/egress** and **Client outgoing/incoming** Zod validations. Their schemas currently resemble each other but legitimately have different boundary responsibilities and transform/presence semantics. **Do not** import Client Context schemas from Server, or consolidate into `shared/contracts` in this task.
- After Server moves under `server/contexts/TravelPlanner/http/schemas/`, remove redundant `Server` suffixes where ownership is unambiguous: e.g. `TravelPlanCreateRequestSchema`, `TravelPlanResponseSchema`, `TravelPlanIdSchema`. Keep explicit imports to distinguish same names in different boundaries. Adjust names consistently with the final POST/PUT/PATCH contracts.
- Keep `StoredTravelPlan` as the persistence representation; the fact it initially has the same shape as HTTP response is **not** sufficient reason to create duplicate DTO interfaces. Validate Server response at egress. Introduce an explicit response Mapper only when meanings/shapes actually diverge.
- `createTracedHttpError` currently contains TravelPlan-specific log context; keep it under that HTTP owner instead of prematurely generalizing. Align its old `[Travel/TravelPlan]` label with the **`TravelPlanner` Context name**, without losing original `cause`, `traceId`, public error code, or Server logging.
- `app/support` is a semantic folder, **not** a promise that every export is cross-runtime. Existing `Loggers`, `TraceId`, `Strings` may remain in use by Nitro where their actual dependencies permit. Clarify concrete runtime constraints in the relevant JSDoc when needed; do not move all support modules as a group.

## 3. Workstream B — Domain representation and named operations

### The established Domain Content concept

One Domain definition owns the six common fields:

```ts
export interface TravelPlanContent {
  readonly title: TravelPlanTitle
  readonly destination: string
  readonly startDate: string
  readonly endDate: string
  readonly description?: string | undefined
  readonly highlights: readonly string[]
}

export type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
  readonly status: TravelPlanStatus
}
```

This is the **canonical representation**, not a HTTP DTO and not proof that every field was runtime-validated. `TravelPlanId` and `status` remain **required** on an established Plan. Do not replace them with optional properties to accommodate new-Plan creation. Do not recreate the same six fields in a second `TravelPlanBasicInformation` type or repeat a long field-name `Pick` for this purpose.

Types that are not Entities (Content, Changes, inputs) do not become Entities merely because they are related to one. Keep the actual Entity in `domain/entities/TravelPlan.ts`; choose small, straightforward Domain-owned modules for Content and Changes rather than inventing a general directory taxonomy. Preserve the original Domain-first naming/searchability policy.

### Concept-owned construction and non-mutating changes

- Delete redundant `TravelPlanNewInput`: the former constructor input has the same structure as `TravelPlan`.
- Use **`TravelPlan.create(values: TravelPlan): TravelPlan`** to construct a canonical value from already boundary-validated values and **defensively copy the highlights array**. This is *Client-side Domain object creation*, **not** UUID issuance, Repository I/O or Server Create.
- Use **`TravelPlan.merge(source, changes)` / `TravelPlanChanges`**, replacing the old `copy` / `TravelPlanPatch`. Keep this as an intentional reference operation in the sample architecture, with tested semantics:
  - Pure/non-mutating, returns a **new** Plan, shallow field replacement, **not deep merge**.
  - Only supplied own-properties apply; absent `description` preserves source, own `description: undefined` applies explicit no-description.
  - `highlights` replaces the entire array, never elementwise merges, and result must not share the array reference with caller or source.
  - `id` is immutable even for runtime values with extra own fields; whitelist accepted change fields or explicitly preserve `source.id`, **do not** rely on TypeScript's excess-property check alone.
  - Existing `status` changes remain represented; do not introduce a Server status-change API in this task.
  - Reject or otherwise safely disallow explicitly `undefined` values for **required non-description** fields; record exact behavior in test and JSDoc.
- Do not add parallel aliases for `copy`, `merge`, `copyWith`, etc. solely to hedge on naming.

## 4. Workstream B — Presentation Form / Application Input

**Final decided Form name: `TravelPlanContentForm`.** It pairs with `TravelPlanRenameForm` and denotes the form for the six editable Content fields. This name supersedes the earlier `TravelPlanForm` proposal and avoids misleading `TravelPlanFullForm` (ID/status and future concepts are not edited here).

- Consolidate the **actual duplicated** `TravelPlanCreateForm` and `TravelPlanEditForm` fields/behavior into `TravelPlanContentForm`, with `new()` (blank), `fromPlan(plan)`, `isValid(form)`, `orderDates(form)`, `toInput(form)`. Preserve semantics: invalid/partial values are valid *Form state*, dates reorder only on the intended UI event, `isValid` remains pure, blank description becomes explicit undefined in Input, highlights are copied. Keep `TravelPlanRenameForm` distinct.
- Consolidate same-shaped `TravelPlanCreateInput` and `TravelPlanUpdateInput` into **`TravelPlanInput`** owned by the Application usecase boundary. The Input has **raw string title**, unlike Domain Content which uses `TravelPlanTitle`. Domain Content and UI Form are **not** interchangeable with Application Input or HTTP DTO.
- **Choose `description: string | undefined` as a required own property on `TravelPlanInput`.** Create/Edit Page Form-to-Input always constructs it. Creation via direct HTTP POST **may** omit it; that is a separate, more permissive ingress contract. Do not incorrectly force POST validation to match the stricter Application object shape.
- Both Create and Full Edit use the Content Form/Input representation but **not the same Form instance or execution state**. Each page still owns its local unpersisted Form, query synchronization, command state, toast, navigation and error UX. Keep UseCases and concrete Error translation **separate**.
- Form -> Application Input -> validated Domain Content -> HTTP Mapper/DTO should respect existing architectural boundaries. No Form-to-HTTP direct mapping, no copying completed Command result into a second declarative `ref`.
- The current Create UseCase validates several Content fields, Update UseCase currently mainly checks title. Sharing a TS Input type does **not** unify runtime validation. Document the actual policies; align if needed based on demonstrated invariant/bug and tests, without prematurely introducing a generic validation framework.

## 5. Workstream B — HTTP Operation semantics (POST / PUT / PATCH)

Current #39 has one PATCH entrypoint serving Rename and Full Edit. **Replace that ambiguous transport contract** with:

| Endpoint | Purpose | Body / absence rules |
| --- | --- | --- |
| `POST /api/travel-plans` | Create; server-issued UUID v7, server-owned Draft status | Existing required core fields; **description omitted / null / string accepted**; no caller ID/status |
| `PUT /api/travel-plans/:id` | **Full replacement of editable Content of an existing Plan** | All six Content fields, including **description property required** (nullable); empty highlights valid |
| `PATCH /api/travel-plans/:id` | Rename only | **Strict title-only** request; unrelated body fields rejected |
| `GET /api/travel-plans/:id` | Find | Preserve existing Domain/HTTP boundaries |
| `GET /api/travel-plans` | List | Preserve deterministic startDate + ID order |

### Important distinction: HTTP Request and Application Input do NOT have to be identical

**POST**: `description` omission means *initial description not supplied*, which is valid. `null` also means initial description absent. String is a description. Preserve the #39 direct HTTP POST omission contract and tests.

**PUT**: `description` **must be present**. `null` explicitly clears the prior description; string replaces it; absence is invalid (4xx). `highlights: []` is a valid explicit empty list. Validate all required fields, title/date constraints and date order at Server ingress. Changing full edit to PUT is **not** merely swapping `method:` in the Client API adapter.

**PATCH**: `plan_title` only (valid string), reject old full-edit body or description fields instead of accepting them silently. Preserve the Rename UseCase and title canonicalization where currently required.

**PUT target existence**: valid-but-unknown UUID yields **404**, **never upsert/create**. Invalid route ID/path remains a 400 API ingress error as defined in #39. Invalid PUT or unknown ID must leave Store unchanged. Existing Plan's `id` and `status` remain unchanged. `POST` remains the only client API operation that creates Plans/UUIDs in this prototype.

### Replacement input ownership and presence

Domain `TravelPlanContent.description?` is optional for a canonical value including absence cases; **that alone cannot prove PUT full replacement's required own-property presence**. Define an appropriately scoped replacement contract (for example `TravelPlanContent & { readonly description: string | undefined }` as an operation-owned type), and ensure the Mapper creates the required HTTP `description` field (`undefined` -> JSON `null`) rather than accidentally dropping it with `JSON.stringify`. Distinguish *value has no description* from *replacement did not specify the field*. Do not convert all incoming optional Domain values indiscriminately.

Repo and UseCase naming should convey whole-Content replacement without confusing it with partial Rename. Keep Domain-first class/variable naming. Do not rename every operation just because HTTP method changes; clarify intended semantics via contract/JSDoc/tests.

Full-edit PUT may overwrite data changed since the Form was loaded. This prototype has no persistence concurrency/version mechanism; document the future concern (ETag / If-Match / optimistic concurrency) without adding an unsupported general-purpose client-side ordering mechanism now.

## 6. Verification / acceptance

Workstreams A and B should be **independently reviewable, logically grouped commits**, even if this draft PR ultimately retains both. Scope may be split into separate PRs if review load warrants it; any split must preserve a durable handoff and track all items here. Commit count minimization is not the goal.

- **Structural regressions**: explicit imports, Context paths, provider injection, Nuxt alias/path resolution, SSR and production build; no obsolete `app/contexts/Travel/` imports or mistaken new contexts; Server `TraceId`/error/logging and `support` runtime behavior.
- **Domain types and invariants**: `TravelPlanId` brand and canonical UUID v7 validation; `TravelPlanContent`/Plan required ID/status; `create()` defensive copy; `merge()` absent/present `description`, ID runtime protection, status preservation, arrays, required undefined fields and source immutability.
- **Form and operation cases**: Create + Edit independently own `TravelPlanContentForm`, blank and fromPlan, validity, date ordering, empty/highlights copy, description null mapping, pending and failure preservation, no double-managed Execution state.
- **Direct HTTP matrices**: POST `description` omitted / null / string and invalid body non-persistence; PUT `description` omitted reject, null clears, string replaces, required six fields, unknown ID 404/no upsert, invalid ID 400, invalid body leaves Store unchanged; PATCH accepts only Rename title and rejects former full-edit request; id/status immutable; HTTP response Zod parse both sides.
- **#39 behavior intact**: Seed five stable IDs; Create server-side UUID v7 only; List SSR / SPA navigation and revisit GET freshness; Detail/Edit saves + toast/refresh; Top Rename; original legacy edit route 302; #37 raw URL/encoded-path/H3 alias/SSR guard; Query vs Command Execution semantics and error traceability.
- Execute `npm test`, `npm run typecheck`, `npm run build`, `python3 -B -m unittest discover -s tests/scripts -p 'test_*.py'`, `git diff --check`; run relevant production HTTP/browser regressions where possible. Report actual outcomes, not inferred success.
- Update `AGENTS.md` only for genuinely normative rules, and keep `docs/agent/`, `docs/architecture-specification.md`, human architecture docs, README, implementation notes and tests synchronized without accidentally treating illustrative examples as implemented features.

## 7. Explicit non-goals / separately tracked matters

**This document covers all agreed-on follow-up *design topics from #39*** (Context naming and Server ownership; Schema duplication/naming; seed/store/support organization; Domain Content/new/copy->create/merge and Changes; Create/Edit Form/Input unification under the final **ContentForm** name; POST/PUT/PATCH operation semantics). It does **not** claim all open issues in the repository belong to this PR.

Defer: replacing the prototype Map with DB, auth implementation or real Analytics Context, another Kernel/Capability, generic Seeder/ID/API schema framework, full shared HTTP contract refactor, Detail/Edit shared layout redesign, Top design overhaul, separate 404 Page, dirty Form/navigation guard, lifecycle changes in [PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27), pagination/filter, event bus, server concurrency implementation, unrelated package/Dependabot PRs. Preserve existing guarantees while not silently pulling these into scope.

## 8. Work protocol and status

The initial PR commit was **planning-only**. Consult the implementation notes and actual diff for development status; do not mark Ready/merge without authorization and completed verification. Begin from a `main` that includes merged PR #39; check the actual remote `main` and #39 merge status first. Development work can be committed in coherent changesets, keeping A and B reviewable; respect the repo's current per-PR commit/push approval process and the project's GitHub identity instructions. A new implementation review should examine contracts independently, not merely adopt earlier suggestions.