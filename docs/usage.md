# Using Lifekeeper

### 1. Deposit One or Multiple Documents
- Click **Store New Document** in the sidebar (or **Upload** on `/dashboard` or `/documents`).
- Drag in one or multiple files at once (`PDF`, `JPG`, `PNG`, `DOCX`, `XLSX`, `CSV`, `TXT` up to 50 MB each).
- Pick a category—**Insurance**, **Health & Medical**, **Legal & Estate**, **Taxes & Finance**, **Family & Vital**, **Property & Vehicle**, **Warranties & Receipts**, **Employment**, **Miscellaneous**, or **Other**—and optionally choose a folder or add tags.
- Prefer an intake queue? Drop files into **Smart Inbox** (`/documents/inbox`) to deduplicate uploads by content hash and review everything before filing.

### 2. Preview, Review & Approve
- In **Documents** (`/documents`), click the **eye icon** on any card or row for **Quick Preview** (renders PDFs, images, or extracted text right in a modal).
- Click any document's **title** to open its full inspector (`/documents/[id]`), where you can view detected issuer/vendor, amounts, due/renewal/expiration dates, source citations, tags, and linked records.
- Click **Approve & Create Records** (or **Convert Approved Data**) to turn extracted information into linked Assets, Bills, Warranties, Subscriptions, or Reminders.

Check the dates and currency before approval. Document review can schedule separate payment, renewal and expiration reminders. A source link opens the extracted passage. A literal match does not guarantee a correct interpretation.

After approval, select **Edit document details**, correct the fields and choose **Save document details**. If the document changed elsewhere, reload before retrying. Update linked records and reminders separately.

### 3. Manage Records, Subscriptions & Reminders
- **Records (`/records`):** Track your **Assets**, **Bills**, **Warranties**, **Subscriptions**, and **Important Dates** with attached proof documents.
- **Subscriptions (`/subscriptions`):** Review monthly equivalents and annual commitments by currency. Totals count active recurring plans that have started. The next payment date is a schedule hint. No exchange rates are applied.
- **Reminders & Calendar (`/reminders`):** Switch between **Upcoming**, **Overdue**, **Completed**, and **Calendar** views, snooze or complete tasks, and inspect AI-suggested reminders.
- **Needs attention (`/records/actions`):** One daily queue surfacing urgent reminders, risk/price-hike insights (`/records/insights`), pending Inbox items, and upcoming renewals.

### 4. Connect, Prepare & Export Proof
- **Life Graph (`/records/connections`):** Link people, documents, assets, bills, and reminders together so related records stay connected.
- **Compare Versions (`/documents/compare`):** Compare an old policy or contract against a renewal to highlight changes in premiums, limits, dates, and terms.
- **Life Readiness (`/records/readiness`):** Simulate preparation checklists for travel, moving, vehicle renewals, or major purchases.
- **Evidence Packs (`/records/evidence-packs`):** Bundle documents for insurance claims or disputes, redact sensitive strings in text copies while keeping originals untouched, and export a checksum-verified ZIP archive.

### 5. Ask the AI Assistant (`/chat`) & Search Anywhere (`Ctrl+K` / `⌘K`)
- Press **`Ctrl+K`** (or **`⌘K`** on Mac) from any screen to search across documents and personal records.
- Open **Assistant** (`/chat`) to look for records and document excerpts. Try the following requests.
  - *"Summarise all my insurance policies."* (Matches extracted policy text and classifications even if a file was named `abc.pdf` or filed under **Other**.)
  - *"How many uploaded documents are subscriptions?"*
  - *"Find all bill due dates in Vault Root and add them to reminders."* (Discovers due dates across random-named files and shows an interactive confirmation card before saving reminders.)

For a single reminder, give one date such as `2027-03-15`. Relative dates like “tomorrow” require a saved time zone. The assistant asks for clarification when the date is ambiguous. Check the proposed day before confirming.

### Sharing, exports and account deletion

- **Sharing** — Archiving a document revokes public links. Restoring it keeps those links disabled. Create a new link to share it again.
- **Account export** — JSON includes document details, extracted text, folders, linked records, comparisons, evidence packs and readiness plans. Personal searches, profiles and conversations are scoped to the requester. The export omits original file bytes, storage paths and sharing credentials. Download original files separately.
- **Account deletion** — Owners can cancel in **Profile** before the deadline. The default grace period is 30 days. Sign-in, data access and billing remain active during this time. Cancel renewals separately in **Billing**.

---

## Workspace Map

| Section | Route | Purpose |
| :--- | :--- | :--- |
| **Overview** | [`/dashboard`](../src/app/dashboard/page.tsx) | Workspace totals, vault storage meter, recent uploads, and upcoming items |
| **Needs attention** | [`/records/actions`](../src/app/records/actions/page.tsx) | Daily priority queue with snooze, resolve, and undo |
| **Documents** | [`/documents`](../src/app/documents/page.tsx) | Multi-file upload, folders, category/tag filters, search, Quick Preview, and detail inspector |
| **Smart Inbox** | [`/documents/inbox`](../src/app/documents/inbox/page.tsx) | Content-deduplicated intake queue with extraction review |
| **Compare Versions** | [`/documents/compare`](../src/app/documents/compare/page.tsx) | Side-by-side policy and contract diff viewer |
| **Personal Records** | [`/records`](../src/app/records/page.tsx) | Assets, Bills, Warranties, Subscriptions, and Important Dates |
| **Life Graph** | [`/records/connections`](../src/app/records/connections/page.tsx) | Interactive typed links across documents and records |
| **Insights** | [`/records/insights`](../src/app/records/insights/page.tsx) | Expirations, price hikes, duplicates, and conflicting-date alerts |
| **Life Readiness** | [`/records/readiness`](../src/app/records/readiness/page.tsx) | Travel, move, purchase, and renewal readiness simulator |
| **Evidence Packs** | [`/records/evidence-packs`](../src/app/records/evidence-packs/page.tsx) | Claim/dispute case builder with redaction preview and ZIP export |
| **Subscriptions** | [`/subscriptions`](../src/app/subscriptions/page.tsx) | Dedicated recurring spend tracker |
| **Reminders & Calendar** | [`/reminders`](../src/app/reminders/page.tsx) | Timeline list and monthly calendar |
| **AI Assistant** | [`/chat`](../src/app/chat/page.tsx) | Grounded vault Q&A, citations, and confirmed reminder creation |
| **Audit Logs, Billing, Settings** | [`/logs`](../src/app/logs/page.tsx), [`/billing`](../src/app/billing/page.tsx), [`/settings`](../src/app/settings/page.tsx) | Activity logs, Stripe plans, notification rules, export & deletion |

---

## Reminders and billing

The reminder list uses the viewer’s profile timezone for calendar deadlines and falls back to UTC. Scheduled notifications use the recipient’s timezone. Midnight UTC still represents an all-day date, including legacy values that may have meant an exact instant. Other timestamps retain instant comparisons. Document review can create separate payment, renewal and expiration alerts. Editing approved details leaves existing reminders unchanged. Resolve conflicting amounts before conversion. Bill, subscription and asset creation require an explicit three-letter currency code. Existing payment reminders survive conversion. Paid or cancelled bills do not schedule new payment alerts.

### Email reminders

Set `RESEND_API_KEY` and `REMINDER_EMAIL_FROM` on the server using a verified Resend sender. Restart the app, check notification preferences and select email when creating a reminder. The form hides this option until both settings are present and leaves it off by default.

Inngest checks due reminders every 15 minutes. As an alternative, schedule `POST /api/v1/cron/process-reminders` with `Authorization: Bearer <CRON_SECRET>`. Choose one scheduler. Failed email can retry independently of the in-app alert. `ACCEPTED` means Resend returned a receipt. Verify inbox delivery separately.

### Stripe subscriptions

1. Start in Stripe test mode. Set `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` and `INTERNAL_API_KEY`.
2. Configure the plans you offer with `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PROFESSIONAL`, `STRIPE_PRICE_AGENCY` and `STRIPE_PRICE_ENTERPRISE`. Add the Enterprise variable manually if needed. Enable subscription updates for those prices in the Stripe customer portal.
3. Send the [configured Stripe events](../src/lib/stripe-server.ts) to `POST /api/v1/webhooks/stripe`.
4. New subscriptions use Checkout. Owners and admins confirm changes to existing subscriptions in the portal. Abandon a change and verify the original subscription stays active. Then confirm a change and verify that the webhook updates the plan without creating a duplicate.
