# Plan List — UI Behavior Specification

This document describes user-observable product behavior, not a required internal application architecture. It accompanies a static HTML/CSS/assets reference; the static markup itself is not a functioning implementation.

## Page and contents

- The page heading is **旅行プラン一覧**, with the small kicker **YOUR JOURNEYS**.
- A navigation link labeled **＋ 新しいプランを作成** leads to the plan-creation page.
- A round, icon-only refresh **button** has the accessible name **旅行プラン一覧を更新**.
- Successful nonempty results appear as a vertical list of Plan Cards, retaining the order supplied for the list. There is no additional sorting or filtering in this page.
- The shared site header contains brand navigation and links for **ホーム**, **旅行プラン一覧**, and **場所の一覧**.
- Framework- and architecture-specific explanatory copy is intentionally excluded from the product-facing reference.

## Plan Card

Each item contains:

- A cover illustration (decorative image with empty alternative text).
- The plan title, presented as a heading and a link to that plan's detail page.
- A status pill: **準備完了** for a ready plan, otherwise **下書き**.
- Start and end date displayed as date text with corresponding semantic `time` elements.
- Selected destination region names, joined with **・** in selection order.
- A visible cue **プランを開く ›**. This is a visual cue, not a second link; the heading link extends its clickable area over the entire card.

The cover is selected by examining the plan's registered visits in order. Use the first visit with a specifically assigned illustration. If an earlier visit has no assigned illustration, continue searching subsequent visits. If none is assigned or there are no visits, show the default journey-landscape illustration. The image mapping and samples are specified by the accompanying asset/fixture reference.

## Page states

| State | Visible behavior |
| --- | --- |
| Loading / refresh in progress | A full-screen modal loading overlay blocks background interaction and displays **旅行プランを読み込んでいます…**; the refresh button is disabled/busy. |
| Successful, nonempty | Show one Plan Card per result in the received order. |
| Successful, empty | Show **旅行プランはまだありません。最初の旅を作成してください。** |
| Failed | Show an alert: **旅行プランの読み込みに失敗しました。右上の更新ボタンから再試行できます。** |
| Refresh | The icon button requests another list retrieval when not already loading. |

A failure can produce an error alert; whether previously displayed cards remain visible alongside that alert depends on retained data. Do not automatically require blanking the cards merely because an error exists. Confirm the relevant example with the product behavior tests before finalizing fixtures.

A failure may also trigger a transient error notification in addition to the inline alert. Exact notification styling, duration and failure-message projection must be verified with the reference before signoff.

## Interaction and accessibility

- Navigation uses links; refresh is a button. A visual style resembling a button does not change navigation semantics.
- The refresh button has a **44 × 44 px** interactive area and a clearly visible focus treatment.
- The plan-card title link has a focus-visible outline surrounding the card; hovering/focusing the card highlights it.
- The page/list exposes a busy state during retrieval. Full-screen loading prevents keyboard, pointer and focus interaction with background content; after closing, focus recovery follows the product interaction contract.
- At narrow viewports the heading actions wrap and cards become two-column layouts, with the opening cue flowing below the card content.
- The app is usable at a minimum body width of **320 px**. Test longer titles, region lists, keyboard-only interaction, and narrow mobile widths.

## Reference fixtures and visual examples

A standalone set of visual fixtures and actual browser screenshots must accompany this document before the package is considered complete. At minimum cover normal cards, empty result, error, loading/refresh, assigned illustration, fallback illustration, desktop and mobile.

No data access implementation, React component hierarchy, framework cache, Query/Command execution mechanics, or internal Domain/DTO schema is prescribed by this specification.
