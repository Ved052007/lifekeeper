# Lifekeeper staging worker

This separate Vercel project serves only `/api/inngest`. The web preview stays behind Vercel authentication. The worker uses the staging branch environment and the same Inngest app ID as the web preview. Keep the worker as the registration target. Syncing the web preview again can redirect jobs back to its protected URL.

## Redeploy

1. From the repository root, run `node scripts/prepare-staging-worker.mjs`. It exports committed code from HEAD to a new temporary directory. It requires Git, Node and tar. Check the printed directory contains only the expected handler under `src/app`.
2. In that directory, run `vercel link --project lifekeeper-staging-worker --scope cool-1270`. Check the linked project before deploying.
3. The worker project's Production slot serves staging traffic. Use the staging database URL, Supabase URL, anonymous key and service role key. Keep `INNGEST_ENV=lifekeeper-staging`, use the same event and signing keys as the web preview, and store a separate random `WORKER_SYNC_TOKEN` as a secret. Never copy the main application's environment file.
4. Run `vercel deploy --prod --scope cool-1270` from the generated directory. Assign the hostname in `route.txt` to the new deployment. Keep the hostname stable between worker builds.
5. Confirm an unsigned POST and an unauthorized PUT return HTTP 401. Register with a PUT to the exact HTTPS endpoint using the worker sync token as a bearer credential. Keep it out of URLs and logs. Confirm the response reports successful registration.
6. In an empty staging workspace, send a `reminders/process.due` event. Check for successful worker POSTs and verify the run in Inngest. An event receipt alone only confirms submission.

The export contains no dashboard, Clerk UI, public document endpoints or customer files. Optional integrations such as Resend need separate staging credentials before testing delivery.

## Staging verification on 2026-12-18

The private web preview returned 401 for Inngest callbacks. The separate signed worker was deployed from Lifekeeper 3d1cdf4 with the worker scripts in this directory. Its initial exports missed src/documents.ts and the PDF parser declaration in src/types/vendor.d.ts. The corrected build passed and the local package comparison matched.

On the hosted worker, GET returned 405. Unsigned POST, invalid-signature POST and unauthorized PUT returned 401. An authorized PUT registered the app successfully. The Inngest SDK accepted a reminders/process.due event with zero staging reminders. Vercel recorded signed POSTs returning 206 and 200. The web dashboard continued redirecting anonymous requests. Worker logs also reported missing AI provider configuration. AI extraction, real notification delivery and full signed-in workflows remain unverified.
