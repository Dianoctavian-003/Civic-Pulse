# Supabase Realtime setup (optional)

Civic Pulse remains fully usable without a Supabase project. The Zustand cache is
the source available to the UI while offline or when this setup is omitted.

## Create a project

1. Create a Supabase account/project yourself and select the Free plan if it is
   available. Supabase may change its account and billing checks; do not enter
   payment details if the dashboard asks for a card or billing information.
   Stop here instead; the application will continue in local-only mode.
2. Open the project's **Connect** dialog to copy the project URL and
   **publishable** key, or use **Project Settings → API Keys**. Do not use an
   `anon` legacy key, `service_role`, or secret key in the app or EAS.
3. Open **SQL Editor**, create a query, and run
   [`docs/supabase/schema.sql`](./supabase/schema.sql). It creates the table,
   applies RLS and explicit grants/policies, and adds the table to Realtime. It
   also updates the category constraint if the earlier setup SQL was already
   used.
4. Verify that `public.reports` appears in **Table Editor**, RLS is enabled,
   and its policies allow only anonymous `SELECT` and validated `INSERT`.
5. In the EAS project, create `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the `preview` environment. Because
   `EXPO_PUBLIC_` values are embedded in the client bundle, use **Plain text**
   visibility; these values are public, not secrets. Enter them in the
   dashboard or EAS CLI, never in source files, the repository, or chat.
6. Verify the configured names with
   `npx eas-cli env:list --environment preview`. Do not share its output.
   Rebuild a preview APK only when separately approved, then verify that a
   report created on one installation appears on another with the feed
   connected.

The SQL grants `anon` only `SELECT` and `INSERT` on the table; updates and
deletes are not available through the feed. The insert policy and table
constraints validate text length, ID shape, category, severity, status, and
coordinate ranges. The schema stores only community metadata: it has no photo,
location-name, or reporter-identity columns.

The app only selects and inserts. It never updates or deletes the server copy;
the primary key makes repeated inserts idempotent. A status change or deletion
on one device is local only, so a later refresh can restore the server's
original report. No photo, Vault path, reporter name, phone number, or NIK is
selected, cached, or sent. Report descriptions, coordinates, category, severity,
status, and timestamp are public to anyone allowed by the anonymous policy.

Anonymous insert is intentionally simple for this course prototype and can be
abused or receive false reports. Do not use it for a production service without
adding an abuse-control design (such as authenticated submission and server-side
rate limiting). Never relax the table grants or put a service-role key in the
mobile app.

## Retry and local fallback behavior

`useCommunityReportFeed` observes NetInfo and attaches the Realtime listener only
while connected. Initial fetch and channel failures retry with exponential
backoff from one second up to 30 seconds. A connection returning triggers a
fresh fetch/subscription. Cleanup removes the NetInfo listener, retry timers,
and Realtime channel. Reports already received are persisted in the local
Zustand cache, so list and map markers remain available offline. Local reports
are queued for insert retries while the app is running and are retried from the
persisted local report list after the next app start.

The Laporan tab reports **Terhubung ke feed komunitas** when subscribed,
**Menggunakan data lokal** when unconfigured, connecting, or offline, and
**Feed gagal, mencoba lagi** during retries. Local reports remain available in
each state; no backend failure blocks report creation or display.
