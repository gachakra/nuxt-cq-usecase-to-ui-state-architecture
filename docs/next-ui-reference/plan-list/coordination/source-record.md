# Plan List UI Reference — Source and Fidelity Record

## 固定参照

- Source Repository: `gachakra/nuxt-cq-usecase-to-ui-state-architecture`
- Initial `main` SHA at kickoff: `eb66e7d7633b07992219306c168cfc0b762b61fc`
- Branch: `next/ui-reference/plan-list`
- Scope: Plan List page and the directly rendered shared Layout/Plan Card/Refresh/Loading/Illustration.
- The source SHA must not be silently advanced during extraction; if a newer reference is adopted, explain precisely why and review the changed scope.

## 初期参照先

- `app/ui/pages/travel-plans/index.vue`: Main list, states, actions, Page CSS
- `app/ui/components/TravelPlanListCard.vue`: Card DOM, status, date, cover image, CSS
- `app/ui/layouts/default.vue`: Header, navigation, footer, Layout CSS
- `app/ui/assets/styles/main.css`: Color/fonts/global styles and common UI vocabulary
- `app/ui/assets/illustrations/PlaceIllustration.ts`: Visit/Spot ID to illustration, fallback
- `app/ui/assets/illustrations/*.svg`: image originals, copy bytes unchanged
- `app/ui/parts/LoadingOverlay.vue`, `app/ui/parts/RefreshButton.vue`: behavior and visual semantics
- `DESIGN.md`: Visual Identity and adopted UI/UX decisions

Related concrete sources, test paths, and fixture provenance must be appended after actual inspection.

## 既に合意した意図的差分

- Remove the header label `Architecture prototype` from the recipient-facing product reference.
- Remove or omit technical architecture-identifying footer copy (currently `Nuxt 4 CQ UseCase → UI State`, `Travel domain is provisional`). Do not invent a replacement product slogan.
- Exclude Vue directives, Nuxt hydration markup, CQ API internals and Agent-specific discussion from `package/`.
- Retain product-level DOM, styles, status copy, images, navigation, and behavior unless a verified divergence is specifically approved.

## 検証記録

- HTML/CSS/Assets: **未抽出**
- Byte-for-byte asset verification: **未実施**
- Desktop/Mobile browser screenshots: **未撮影**
- Browser comparison with source: **未実施**
- Behavior/state inventory verification: **未実施**
- Independent Reviewer: **未実施**

The record above describes the kickoff only and does **not** claim a finished UI Reference Package.
