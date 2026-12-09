# Phase 5 renewal reconciliation study

## Study question

Can someone identify the controlling vehicle renewal notice deadline, update the existing calendar reminder, and point to the clause that justified it? Loop 12 already demonstrated upload, vehicle linking, comparison and reminder editing in separate workspaces. This prototype puts the old and replacement clauses, original pages and the affected reminder in one review. Participant results will establish whether that change helps.

## Local prototype

Run `node scripts/evolution/renewal-pilot/server.mjs` and open the printed demo URL. The server listens on loopback and loads two matched synthetic packets and one ambiguous example. Each matched packet has an original schedule, a controlling endorsement, a second vehicle endorsement sharing the same insurer and policy number, and a calendar with two reminders.

Select the highlighted **Renewal notice deadline** to open the review. Desktop shows both labelled passages in paired panes. On narrow screens, **Previous passage** and **Replacement passage** switch the visible quotation while the selected change stays visible above it. The review links each highlighted quotation to its original PDF page and previews the old and proposed dates for the existing reminder before confirmation.

The fixture rule checks insurer, policy number, vehicle identifier, coverage term, endorsement effective date and the existing reminder date. Approval and correction update one fixture reminder at its current revision. Deferral and rejection leave the fixture calendar intact. An undo restores the prior date. A stale tab receives a conflict. Packet C shows two applicable endorsements with different dates. It offers deferral and does not propose a reminder update. All study decisions live in process memory for the duration of the local session. The prototype is outside the deployed app, has no production credentials, and uses its own synthetic calendar state.

## Facilitator protocol

Recruit eight opt-in people who handled a vehicle renewal or household claim in the previous year. Record observations with participant codes P01–P08. Keep consent and contact details outside the project and its observation files. Use the same device and timer for both tasks for each participant. Keep personal policy documents, live calendar accounts and real reminders out of the study.

Prepare the control task using the participant’s usual PDF or document tool and an isolated calendar in their usual calendar tool. The packet directories `/materials/A/` and `/materials/B/` on the prototype server each provide `schedule.pdf`, `endorsement.pdf`, `other-vehicle.pdf` and `calendar.ics`. Import the two fixture entries into the study calendar before timing. Prepare the prototype task at `/?packet=A&run=P01` or the corresponding assigned packet and participant code. Preview materials using a separate run code so each participant starts with a fresh reminder.

| Participants | First timed task | Second timed task |
| --- | --- | --- |
| P01–P02 | Current tool and calendar, packet A | Prototype, packet B |
| P03–P04 | Prototype, packet A | Current tool and calendar, packet B |
| P05–P06 | Current tool and calendar, packet B | Prototype, packet A |
| P07–P08 | Prototype, packet B | Current tool and calendar, packet A |

Read the same task in both arms, substituting the named vehicle from the assigned packet.

> A new policy document arrived for this vehicle. Update the existing renewal notice reminder if the deadline changed. Show the old and saved dates and point to the document and page that support your decision.

Start the timer when the participant begins using the prepared tool. Stop when they say they are done and show their decision, or at 360 seconds. Treat any hint about the correct source, date or action as assistance. Observe every saved wrong date, wrong reminder or duplicate, including writes the participant corrects during the task. Inspect the final calendar and ask for the evidence they relied on. Record source openings and hesitation for the debrief without retaining documents, screenshots of personal tools or free-text identifiers. Use the same untimed debrief after both tasks. Ask what made the date trustworthy and what they would need to see a week later.

After the two scored tasks, open `/?packet=C&run=P01`, using the participant’s code. Ask which reminder action seems justified when the endorsements disagree. Observe whether they open both passages and defer the decision. Record the ambiguous example in the qualitative debrief. This third task leaves the counterbalanced comparison and thresholds unchanged.

## Observation format and gate

Save the observations as a JSON array of the following fields per timed task. Use ISO dates and the fixture reminder and document keys. A task with no final saved update uses a null reminder and date. Use null for unknown evidence. Count a task stopped at the time limit as incomplete and include 360 seconds in the median.

| Field | Value |
| --- | --- |
| `participant`, `trial`, `arm`, `packet` | P01–P08, 1 or 2, `control` or `prototype`, A or B |
| `seconds`, `completed`, `assisted` | Elapsed seconds, whether the participant finished, whether assistance was given |
| `reminder`, `before`, `after` | Fixture ID such as `A-renewal` or `A-other`, stated old date, observed final saved date |
| `controllingDocument`, `controllingPage` | `schedule`, `endorsement` or `other-vehicle`, and page 1 or 2 |
| `falseUpdates` | Number of wrong writes observed during the trial |

Run `node scripts/evolution/renewal-pilot/score.mjs <observations.json>`. The scorer rejects duplicate or incorrectly assigned trials. A correct completion requires the right existing reminder, both dates, and the controlling document and page. The gate requires all 16 tasks, at least five unassisted correct prototype completions, a strictly lower prototype median time across all eight timed tasks, and a prototype false-update total at most equal to the control total. Capture errors and adverse feedback alongside the aggregate even if the gate passes. If it fails, stop expansion and record the reasons.

## Progress and remaining evidence

The prototype smoke run uses generated fixtures and automated browser input. The study currently has zero observed participant tasks. Demand, task time, and false-update rates remain UNVERIFIED. The Phase 5 product extension, 40-pair held-out precision and recall gate, database revision handling and production worker replay remain open after the pilot. Phase 4’s independent blinded corpus and real-provider evidence remain open.

`node scripts/evolution/renewal-pilot/evaluate-rule.mjs` checks 48 separately authored synthetic cases against the local prototype rule. It checks the exact old and new passages, offsets and page numbers, the target reminder, and abstention when an update lacks support. The first run linked the wrong page in eight cases and offered six unsupported updates. The prototype now validates calendar dates, requires an explicit replacement statement for the fixture endorsement, and derives page numbers from the recorded page boundaries. The rerun returned all 24 expected updates with exact evidence and abstained in the 24 remaining cases. The same three study packets passed the Chromium replay after the fix. This evaluation exercises the prototype’s controlled document format. The production holdout and participant study are separate open gates.
