# Phase 6 evidence review and navigation

Needs attention, Documents and Records are the three workspace destinations. The existing workspace header provides capture and search. Needs attention uses the existing action and insight sources. Overview, Smart Inbox, readiness plans, evidence packs, reminders, and settings retain their URLs. Records includes recent saved version comparisons and the reminders attached to either document in a pair. A comparison links each source to its document, original page where available, scoped questions, and evidence-pack selection.

## Review decisions

- A selection stores its purpose and export mode. New reviews record the capture generation when present, the source text hash, the original storage path hash when relevant, and the reviewed incident day. Verified policy dates can include exact source spans. The original digest binds exported bytes to the reviewed file.
- Applicability uses the recorded effective date through the day before recorded expiry. Policies with overlapping recorded terms remain eligible during the overlap. A policy with no verified interval needs explicit confirmation for the saved incident day. The date rule uses the reviewed record and does not infer insurer coverage or interpret endorsements.
- Changing the incident date reevaluates stored policy selections. A new capture flags selections for the changed document. Archive, deletion and other source revisions are checked on read and export. Stale selections remain visible with a reason. Users can export unaffected selections and reopen the affected review from the checklist.
- Text copies still require a preview and mask confirmation. ZIP export verifies selected original bytes, rechecks pack and source revisions before returning the response, and retains the 16-file and 32 MiB limits.
- Phase 5 was stopped at the user's direction. Phase 6 uses existing explicit source review, saved comparisons and reminder actions. Participant observations and the integrated renewal decision holdout remain unverified.

## Editorial artwork

The two synthetic illustrations were generated separately with the built-in image generation tool, then resized and encoded locally as WebP. Their workflow labels are rendered in HTML. The Documents illustration is rendered for an empty, unfiltered first page.

| Asset | Size | Use |
| --- | ---: | --- |
| [Policy and reminder](../../public/images/evolution/policy-reminder.webp) | 1050×700, 81,802 bytes | First use |
| [Household documents](../../public/images/evolution/archive-documents.webp) | 750×500, 9,524 bytes | Empty Documents |

<details>
<summary>Image generation prompts</summary>

**Policy and reminder**

Generate a single wide landscape 3:2 realistic editorial still-life illustration for a premium private household archive app. Warm bone vellum and cream clean unbroken background, ink brown, restrained dusty claret and amber. Show one realistic generic vehicle policy page lying on a clean tabletop, with exactly one short horizontal clause visibly highlighted in warm amber. At the direct right edge of that line, a folded claret paper index tab or slim physical connector leads toward a single small desk calendar card, with one date cell marked in claret, visualizing a policy clause becoming a reminder. Crisp close-up from a slight overhead angle, soft side light and gentle controlled shadows, luxurious restrained archival paper texture, naturally textured physical objects, polished editorial photography. Fill the frame with the document and the aligned small calendar card, generous clean edges. The document typography should be unobtrusive fine pseudo text strokes with no legible words or branding, the calendar grid has no legible labels. No logo, no people, no personal details, no laptop mockup, no app UI, no captions. Wide layout with no busy objects beyond those two materials. This is a synthetic policy, not an actual insurer document.

**Household documents**

Generate a single landscape 3:2 realistic editorial still-life photograph for the empty document collection in a premium private household archive app. Airy, warm bone tabletop in a small home archive, natural soft side lighting, restrained light cream and folded muted claret accents. A neatly composed, shallow stack of recognizable household papers: one thin policy sheet with fine text-like marks, one small shop receipt with subtle ruled lines, and one plain appliance warranty booklet with a tiny outline emblem and matte paper. Warm textured paper, small pale shadow, no text large enough to read, no brands, logos, watermark, people, devices, overlays or UI. Keep objects concentrated in the center with generous warm blank margins on all four sides. A refined archive still life, realistic paper details and simple quiet composition. All objects are synthetic.

</details>

See [execution state](EXECUTION_STATE.md#implementation-phase-6) for test commands, outcomes, and open gates.
