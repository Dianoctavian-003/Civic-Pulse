# Architect's Audit Checklist — Pertemuan 11–14

## Check 1: Error Handling & Permissions

| Status | Evidence |
| --- | --- |
| Pass | [useLocationTracking.ts](../src/hooks/useLocationTracking.ts) checks/request location permission just in time, distinguishes blocked/denied, surfaces GPS errors, and removes the location watcher. |
| Pass | [ReportCreationModal.tsx](../src/components/ReportCreationModal.tsx) requests camera permission only when creating a report and shows retry/settings actions for denied or blocked permissions. |
| Pass | [reportFeed.ts](../src/services/reportFeed.ts) reads only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, validates incoming report rows and the Supabase URL, reports incomplete configuration, and never logs report fields or key values. |
| Pass | [useCommunityReportFeed.ts](../src/hooks/useCommunityReportFeed.ts) handles network/feed failures explicitly and retains local-only operation when the feed is not configured or available. |

## Check 2: Graceful Fallbacks & Skeleton UI

| Status | Evidence |
| --- | --- |
| Pass | [useCivicStore.ts](../src/store/useCivicStore.ts) persists community feed reports and merges them with local/demo data; received reports remain available when offline. |
| Pass | [App.tsx](../App.tsx) displays “Terhubung ke feed komunitas”, “Menggunakan data lokal”, or “Feed gagal, mencoba lagi”; local reports remain available during disconnection and retries. |
| Pass | [LoadingSkeleton.tsx](../src/components/LoadingSkeleton.tsx), [App.tsx](../App.tsx), and [CivicMapSection.tsx](../src/components/CivicMapSection.tsx) provide animated hydration/list placeholders and a map-loading placeholder. |
| Pass | [SUPABASE_REALTIME_SETUP.md](./SUPABASE_REALTIME_SETUP.md) documents optional setup, anonymous access boundaries, privacy scope, setup risks, and local fallback. |

## Check 3: Unsubscribe & Cleanup

| Status | Evidence |
| --- | --- |
| Pass | [CategoryFilterBar.tsx](../src/components/CategoryFilterBar.tsx) unsubscribes the debounced `switchMap` search stream in its effect cleanup; [searchPipeline.ts](../src/utils/searchPipeline.ts) cancels stale searches. |
| Pass | [useCommunityReportFeed.ts](../src/hooks/useCommunityReportFeed.ts) removes the NetInfo listener, clears retry timers, closes the Realtime channel, and clears its in-memory publish queue on unmount. |
| Pass | [LoadingSkeleton.tsx](../src/components/LoadingSkeleton.tsx) cancels its Reanimated loop on unmount. |
| Pass | [useLocationTracking.ts](../src/hooks/useLocationTracking.ts) and [CivicMapSection.tsx](../src/components/CivicMapSection.tsx) keep their GPS/WebView lifecycle cleanup. |

## Check 4: Laporan, Identitas & Tema

| Status | Evidence |
| --- | --- |
| Pass | [ReportDetailModal.tsx](../src/components/ReportDetailModal.tsx) validates category, non-empty description (up to 500 characters), and user-report status before saving through the persisted [useCivicStore.ts](../src/store/useCivicStore.ts) action. Demo and community reports render as read-only. |
| Pass | [App.tsx](../App.tsx) confirms user-report deletion, removes its local metadata/marker, then deletes the associated Vault file. File deletion failures are logged and surfaced without restoring a removed report or crashing the UI. |
| Pass | [ProfileTab.tsx](../src/components/ProfileTab.tsx) loads, saves, and deletes reporter identity through [reporterIdentity.ts](../src/services/reporterIdentity.ts); storage failures are reported in the interface. |
| Pass | Profile theme choices and six local-alert preferences update the persisted Zustand store. The profile also summarizes report counts by status, provides report-creation help, and states the local-storage/privacy boundaries. |
| Pass | Detail edit fields use `KeyboardAvoidingView`; editable actions and selectors have accessible labels and touch targets of at least 44 points. |

## Check 5: Local Alert Center

| Status | Evidence |
| --- | --- |
| Pass | [useCivicStore.ts](../src/store/useCivicStore.ts) persists alert history and per-kind preferences, defaults old records without a read marker to unread, and caps history at 50 items. |
| Pass | [App.tsx](../App.tsx) records report saves/status changes, connection transitions after initial connectivity is known, and geofence transitions only while GPS tracking is active. Store preferences gate each alert kind. |
| Pass | [LocalNotificationModal.tsx](../src/components/LocalNotificationModal.tsx) shows unread state and offers mark-all-read and confirmed clear-all actions. The center uses no push-notification service. |

## Check 6: Document Vault & App Branding

| Status | Evidence |
| --- | --- |
| Pass | [DocumentVaultTab.tsx](../src/components/DocumentVaultTab.tsx) displays the Vault directly in the Dokumen tab, previews image files, and confirms file deletion. The camera action reuses the existing report-camera flow. |
| Pass | [documentVault.ts](../src/services/documentVault.ts) copies picked files into the app's `documentDirectory/vault`, validates PDF/image extensions and MIME type, enforces a 10 MB limit, sanitizes names, and rejects traversal on delete. |
| Pass | [CivicPulseApp.integration.test.tsx](../__tests__/CivicPulseApp.integration.test.tsx) verifies direct-tab access, picker cancellation/import, image preview, confirmed deletion, and report-photo reference synchronization; [documentVault.test.ts](../__tests__/documentVault.test.ts) covers copy, size/type validation, name safety, and deletion. |
| Pass | [app.json](../app.json) points to the Civic Pulse artwork in `assets/icon.png`, a transparent adaptive foreground with blue background, and the splash image in `assets/`. Android launcher icon changes require a new native build. |

## Check 7: Shared Tab Presentation

| Status | Evidence |
| --- | --- |
| Pass | [AppHeader.tsx](../src/components/AppHeader.tsx) is the single branded gradient header for all four tabs. The optional home greeting changes only its text; a fixed spacer preserves header height on other tabs. |
| Pass | [App.tsx](../App.tsx) renders one page heading below the header on Laporan, Dokumen, and Profil. Profile and Document Vault no longer repeat their page titles. |
| Pass | [HomeOverview.tsx](../src/components/HomeOverview.tsx) starts with the GPS controls, then “Buat Laporan” / “Pilih jenis kejadian”; category cards continue to open a preselected report form. No separate report banner remains. |
| Pass | [CivicPulseApp.integration.test.tsx](../__tests__/CivicPulseApp.integration.test.tsx) verifies shared header, page titles/subtitle, greeting visibility, stable header height, and category-based creation. |

## Check 8: Watermarked Capture Validation

| Status | Evidence |
| --- | --- |
| Pass | [ReportCreationModal.tsx](../src/components/ReportCreationModal.tsx) waits for the captured camera image `onLoad` and watermark text layout, then allows the ViewShot capture after two animation frames; capture stays JPEG quality 0.92 with `tmpfile` output. |
| Pass | [documentVault.ts](../src/services/documentVault.ts) checks captured file existence and rejects results smaller than 32 KB before copying them to Vault. The form displays a clear error and an accessible retake action. |
| Pass | [reverseGeocoding.ts](../src/services/reverseGeocoding.ts) performs user-triggered Nominatim lookup with a Civic Pulse User-Agent, a 1.1 s per-process request interval, a 75 m in-memory cache, and a 3 s timeout; offline, empty, and failed results retain the coordinate/time fallback. The UI and watermarked image show OSM attribution. |
| Pass | [ReportCreation.integration.test.tsx](../__tests__/ReportCreation.integration.test.tsx), [reverseGeocoding.test.ts](../__tests__/reverseGeocoding.test.ts), and [watermark.test.ts](../__tests__/watermark.test.ts) cover loading, capture layout, address/no-address, cache, rate limiting, offline, and timeout behavior. [reportFeed.test.ts](../__tests__/reportFeed.test.ts) verifies location names and photo paths are excluded from Supabase inserts. |
| Pass | [documentVault.test.ts](../__tests__/documentVault.test.ts) rejects a 22 KB sample and accepts a normal-sized capture; [useCivicStore.test.ts](../__tests__/useCivicStore.test.ts) covers local location-name persistence. |

## Check 9: Supabase Schema & Least-Privilege Feed

| Status | Evidence |
| --- | --- |
| Pass | [schema.sql](./supabase/schema.sql) creates the metadata-only `public.reports` table, accepts all report categories/severities/statuses supported by [reportFeed.ts](../src/services/reportFeed.ts), validates text and coordinate ranges, enables RLS, and adds the table to Realtime. |
| Pass | The SQL revokes table privileges from `PUBLIC`, `anon`, and `authenticated`, then grants `anon` only `SELECT` and `INSERT`; policies explicitly scope reads and validated inserts to `anon`. No photo, location name, or reporter identity is stored in the feed schema. |
| Pass | [SUPABASE_REALTIME_SETUP.md](./SUPABASE_REALTIME_SETUP.md) documents SQL verification, local fallback, retry states, exact EAS variable names, and Plain text visibility for public `EXPO_PUBLIC_` values; no project URL or key is committed. |

## Profiling results

| Device / test condition | Frame-time or FPS result | Notes |
| --- | --- | --- |
|  |  |  |

Profiling values are intentionally blank until measured on a physical device.
Automated tests and static inspection do not establish 60 FPS or prove the
absence of every native memory leak. New native dependencies require a later
approved EAS build for device validation.
