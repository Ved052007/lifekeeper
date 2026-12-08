# Design direction

## Loop 0 baseline

| Observed surface | Baseline |
| --- | --- |
| [Landing, desktop](baseline/landing-desktop.png) | Warm paper background, large serif headline, forest green actions, navigation above the hero, and a row of privacy claims. Clear calls to action sit within a tall first section. |
| [Landing, mobile](baseline/landing-mobile.png) | The navigation reduces to logo and auth actions. Headline wraps to three lines, actions stack, and trust claims wrap vertically. No viewport-width overflow was measured at 390 px. |
| [Sign-in, desktop](baseline/sign-in-desktop.png) | Lifekeeper framing matches the landing. The Clerk development widget adds its own shadow, branding, and default “My Application” title. |
| [Component showcase, desktop](baseline/showcase-desktop.png) | Public fixture uses the workspace shell. It shows persistent navigation, command search, upload and assistant actions, tiles for colors, tabbed examples, rounded panels and button variants. |

## Current standards in source

- Semantic tokens and theme overrides are in `src/app/globals.css` and `tailwind.config.ts`. Typography uses DM Sans for UI and DM Serif Display for headings. Palette uses warm neutrals, forest green, sage and terracotta. The theme wrapper supports light/dark and system preference.
- `src/components/layout/lifekeeper-shell.tsx`, the sidebar and header search define the navigation hierarchy. `src/components/ui/` contains Radix wrappers, forms, tables, dialogs and editor components. The showcase is a visual reference for the current implementation only.
- Keyboard, focus, screen-reader, reduced-motion and WCAG 2.2 AA verification remain UNVERIFIED. No authenticated dashboard, vault, records, reminders or settings screenshots were taken. Pre-existing ignored screenshots were excluded because their revision, data and capture conditions were unknown.

Loop 1 limited interface changes to truthful vault copy and visible retry messages for unavailable summaries. The screenshots above remain the Loop 0 visual baseline.

## Loop 2 research

The review used public first-party production screenshots, manuals and design notes. Product behaviors below are documented or depicted by their makers. The selected direction is an interpretation for Lifekeeper.

| Reference | Observed pattern and use |
| --- | --- |
| Linear | The published refresh reduces sidebar contrast and redundant dividers, and separates location from view actions. Our preview keeps the record index more prominent than its navigation. [Linear interface refresh](https://linear.app/now/behind-the-latest-design-refresh) |
| Raycast and Arc | Raycast ties actions to the currently selected result and documents keyboard navigation. Arc groups related tabs with spaces and makes common actions available from its command bar. Lifekeeper keeps action scope visible in the record inspector. [Raycast Action Panel](https://manual.raycast.com/action-panel), [Arc for Windows release notes](https://resources.arc.net/hc/en-us/articles/22513842649623-Arc-for-Windows-2023-2026-Release-Notes) |
| Notion and Stripe | Notion tables expose record properties and offer side-peek detail. Stripe places search and filtering close to payments, customers and other resources. Lifekeeper exposes one search field and one labeled status filter above the list. [Notion table view](https://www.notion.com/help/tables), [Notion views and side peek](https://www.notion.com/help/views-filters-and-sorts), [Stripe Dashboard search](https://docs.stripe.com/dashboard/search) |
| Apple and Figma | Apple's split-view guidance preserves selection and adapts navigation to compact widths. Figma's properties panel follows the active selection. Lifekeeper uses a divided inspector at wide widths and a modal sheet at compact widths. [Apple split views](https://developer.apple.com/design/human-interface-guidelines/split-views), [Figma right sidebar](https://help.figma.com/hc/en-us/articles/360039832014-Design-prototype-and-explore-layer-properties-in-the-right-sidebar) |
| Vercel | Geist documents scales by role and supports deliberate foreground/background pairings. Lifekeeper gives status, focus, canvas and selected surfaces separate tokens. [Geist colors](https://vercel.com/geist/colors) |

Secondary discovery included shipped screens on [Mobbin](https://mobbin.com/) and the indexed pattern guide for [Refero](https://refero.design/how-it-works). [Dribbble dashboard examples](https://dribbble.com/tags/dashboard), [Awwwards editorial examples](https://assets.awwwards.com/awards/gallery/2020/10/live-presentation-chiara-denis-petr.pdf), the indexed [Behance personal-finance concept](https://www.behance.net/gallery/248710675/AI-Personal-Finance-Management-Platform-UX-UI-Design), and the [Figma component properties playground reference](https://help.figma.com/hc/en-us/articles/5579474826519-Explore-component-properties) provided concept and documentation context. Direct browser access to the Pinterest design board, Behance search gallery and Figma Community was unavailable. No third-party design assets were imported.

## Directions considered

| Direction | Fit for sensitive records | Density and navigation | Extensibility |
| --- | --- | --- | --- |
| Command-led workspace | Search results can stay concise. Details and evidence need a follow-on surface. | Fast on repeated keyboard tasks. First-time navigation relies on knowing what to search for. | Strong as a global action layer alongside a visible index. |
| Records ledger | Structured dates and states support triage. Source excerpts need a separate treatment. | Strong for comparisons and batches. Wide columns compete for space on narrow screens. | Best for finances, reminders and other structured record lists. |
| **Private archive** | Contents stay in the selected record's inspector, with source excerpts opened on demand. | A compact two-column index fits the review task. Selection holds its relationship to the inspector. The compact sheet keeps rows readable. | The same hierarchy can carry a vault document, policy, bill, or readiness record with a different set of detail fields. |

**Selected direction: Private archive.** A paper-toned index and claret selection rule establish the identity. Editorial type marks section boundaries. Smaller functional labels carry the detail. The layout uses a single working surface, thin rules, and elevation for overlays. The design shows meaningful record states and scoped actions. Use the command-led pattern for quick access and the ledger pattern for dense comparison views.

## Component standards

| Area | Standard |
| --- | --- |
| Color | Semantic tokens in `archive.module.css`. Light uses bone canvas `#f4f0e8`, paper `#fffdf8`, ink `#24201c` and claret `#753b33`. Dark uses near-black canvas `#1b1917`, warm surface `#26221f`, pale ink `#f3ebe0` and lighter accent `#e8a893`. Status pairs carry a label and icon. Reserve amber for review, rust for overdue, green for current and neutral for archived. |
| Type and spacing | DM Sans for controls and record data, DM Serif Display for archive section titles, and tabular numerals for dates. Use 4, 8, 12, 16, 24 and 32 px steps. Keep metadata at 13 px, record rows at 14 px and the title at roughly 26–37 px. |
| Grid and surface | Use one bordered archive surface. Above 1,200 px viewport width the index fills the first column and the inspector gets at least 256 px. Compact layouts keep the index in one column and open the record in a sheet. Gutter grows from 16 to 32 px. Use a 6 px radius on structural corners and fields. |
| Forms and navigation | Pair every input with a visible label. Group filters above their results and report result counts in a live region. Keep navigation separate from view controls. Preserve row selection by stable ID and use a scoped detail heading and an explicit source disclosure. |
| Components and states | Reuse `RecordStatus` for the four states. Use semantic tables, row-header buttons and icon-plus-text labels. Reserve filled buttons for primary commitments, outlined buttons for view changes and destructive styling for confirmed destructive actions. Empty search results state what happened. |
| Access and motion | Visible 2 px keyboard focus, 44 px minimum record action and filter control height, and a predictable Escape/return-focus path in the Radix sheet. Text tokens target 4.5:1 against their supported surfaces. Respect reduced-motion preference for the sheet and anchor navigation. [WCAG contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |

`/components-showcase` is the verified entry point. It uses synthetic records to exercise search, filtering, wide inspection, compact inspection and the theme provider. The earlier component gallery is still available below the preview. Applying the archive foundation to authenticated product pages is scheduled for Loop 3.

### Verified preview

| View | Capture |
| --- | --- |
| Desktop 1440 × 900 | [Light archive](loop-2/desktop-light.png) and [dark archive with source disclosure](loop-2/desktop-dark.png) |
| Tablet 768 × 1024 | [Archive index](loop-2/tablet-light.png) |
| Mobile 390 × 844 | [Archive index](loop-2/mobile-light.png) and [record inspector](loop-2/mobile-inspector.png) |

Across paper, canvas and selection surfaces, the minimum of 18 tested text and status pairings per theme was 5.64:1 in light and 6.74:1 in dark. Chromium verified Enter selection and source disclosure, filter and search results, the compact sheet, Escape focus restoration, a 44 px close target and reduced motion. These checks cover the showcase and its tested states. Full assistive technology and signed-in application validation are pending.

## Loop 3 product adoption

The application uses paper surfaces, tinted selection, restrained borders and a warm accent in both themes. The responsive shell exposes workspace destinations, search, notifications and upload. The sidebar prioritizes destinations and puts document categories behind disclosure. Compact navigation and assistant history use dialog-based sheets. Overview, records and reminders use divided summary strips so the lists and timelines carry the main visual weight.

The vault opens as a document index. Grid view remains an alternate mode. Recent uploads are expandable, and quick preview loads authorized extracted text on demand. The global palette supports navigation, authorized vault results and assistant handoff with keyboard traversal and a visible search state. Sign-in and sign-up share the archive frame. Onboarding uses a labeled progress bar and a heading for the current step.

| Surface | Chromium capture |
| --- | --- |
| Workspace | [Overview](loop-3/overview-desktop.png), [search](loop-3/search-mobile.png) |
| Documents | [Vault](loop-3/vault-mobile.png), [preview](loop-3/preview-mobile.png), [document detail](loop-3/document-desktop.png) |
| Records | [Personal records](loop-3/records-tablet.png) |
| Reminders | [Calendar](loop-3/calendar-tablet.png), [timeline](loop-3/timeline-mobile.png) |
| Assistant and settings | [Assistant](loop-3/assistant-mobile.png), [dark settings](loop-3/settings-mobile-dark.png) |
| Account entry | [Dark onboarding](loop-3/onboarding-step-mobile-dark.png), [Clerk sign-up](loop-3/sign-up-mobile.png) |

Product captures use synthetic archive data in a loopback-only instance. The public sign-up capture uses an untouched Clerk form with no credentials entered. See [verification](VERIFICATION.md) for runtime scope and remaining accessibility checks.

## Loop 4 regression check

The Loop 3 workspace browser harness passed again at its desktop, tablet and mobile widths, along with the public design showcase. This loop changed data services and removed unused code. Existing Loop 3 captures remain the visual reference.

## Loop 5 Smart Inbox

The workspace presents captured files, the selected source and its review. Desktop review shows the original PDF alongside the editable form. Compact layouts cap the file list and use the original preview control for PDF inspection. The reviewer can see an excerpt beside extracted values and choose which records to create. Selected record forms explain their relationship to the source.

[Desktop review with original PDF](loop-5/review-desktop.png), [mobile review](loop-5/review-mobile.png) and [accepted links on mobile](loop-5/accepted-mobile.png) show the synthetic browser workflow.

## Loop 6 record connections

Connections open from individual document and record details. Each row shows the relationship type, linked record and actions. Suggested links show their source before confirmation. The page uses the private archive palette and wraps actions below the link in compact layouts. [Desktop vehicle view](loop-6/vehicle-desktop.png) and [mobile vehicle view](loop-6/vehicle-mobile.png).

## Loop 7 document comparison

The vault detail opens a comparison with the selected file. A labeled earlier/current selector, summary and table support scanning the result. Selecting a row highlights the literal text in both source panels. PDF previews open on request. Compact layouts stack the sources while retaining the earlier/current column labels. Suggested checks and explicitly saved comparisons appear beneath the evidence. [Desktop comparison](loop-7/desktop.png) and [mobile comparison](loop-7/mobile.png).

## Loop 8 record insights

The Personal Records header leads to a deadline-ordered list. Each row exposes its evidence and suggested next step when expanded. Confirmed record facts and possible matches have explicit labels. Source links return to the existing record detail. Reviewed findings can be reopened from the same workspace. [Desktop insights](loop-8/desktop.png) and [mobile insights](loop-8/mobile.png).

## Loop 9 Action Center

Active work opens in Today. View tabs move between dated work, opportunities, review, resolved items and snoozes. Expand a row to see the evidence and actions. A weekly briefing shows upcoming commitments without interrupting the list. The layout places the briefing alongside the list on wide screens and stacks it on compact screens. [Desktop Action Center](loop-9/desktop.png) and [mobile Action Center](loop-9/mobile.png).

## Loop 10 Life Readiness

The event heading and date controls lead into preparation progress and the timeline. Recorded conflicts have direct links to sources. The current date and the proposed date are both visible during preview. Linked records, costs and event details sit beside the timeline on wide screens and stack on mobile. [Desktop conflict](loop-10/desktop.png) and [mobile preview](loop-10/mobile.png).

## Loop 11 Evidence Packs

Case context, evidence selection and the editable narrative stay in one workspace. The checklist exposes gaps by purpose. Suggested files retain direct vault links and display the reason and a recorded excerpt when available. The text-copy preview shows the resulting redaction before selection. Export lists each selected representation and asks separately about originals and the case narrative. [Desktop preview](loop-11/desktop.png) and [mobile preview](loop-11/mobile.png).

## Loop 12 policy handoffs

Inbox places the recorded vehicle match and possible policy versions beside the manual review. Each comparison opens the proposed pair in date order with page evidence, a save control and links to the originals. [Renewal comparison](loop-12/comparison.png).

## Loop 13 deferred controls

Records shows a status while a selected panel loads. Smart Inbox shows a status while the requested preview opens. Storage and alerts retain their place in the workspace shell and use a shared data request.

## Loop 14 workflow check

Chromium reopened the Inbox preview, confirmed the vehicle and displayed expiry, saved the comparison and navigated to Evidence Packs through global search. The local workflow checked 390, 768 and 1440 px. The user continues to confirm the vehicle, expiry and comparison through the existing review controls.

## Loop 15 visual refinement

The Vault review uses a shorter heading, a status that wraps on narrow screens, and persistent labels for extracted fields. The date hints explain the related reminders and are associated with their controls. Document titles can wrap alongside their category, and keyboard and assistive technology users can identify delete, citation and rejection controls.

Upcoming Activity makes each reminder link visible and gives it a name. The dashboard and assistant use full-opacity text tokens for secondary labels. The signed-out landing page uses the archive palette and a wrapping header. Shared tabs respect reduced motion. Chromium reflow and keyboard checks and axe scans targeted the applicable [WCAG 2.2 AA criteria](https://www.w3.org/TR/WCAG22/). See the [verification results](VERIFICATION.md#loop-15-comprehensive-testing--final-visual-refinement).
