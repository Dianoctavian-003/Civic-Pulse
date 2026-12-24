# Architect's Audit Checklist — Pertemuan 11–13

## Check 1: Error Handling & Permissions

| Status | Evidence |
| --- | --- |
| Pass | [useLocationTracking.ts](../src/hooks/useLocationTracking.ts) checks/request location permission just in time, distinguishes blocked/denied, surfaces GPS errors, and removes the location watcher. |
| Pass | [ReportCreationModal.tsx](../src/components/ReportCreationModal.tsx) requests camera permission only when creating a report and shows retry/settings actions for denied or blocked permissions. |
| Pass | [reportFeed.ts](../src/services/reportFeed.ts) validates incoming report rows, validates the Supabase URL, reports incomplete configuration, and uses only the publishable public key reference. It never logs report fields or key values. |
| Pass | [useCommunityReportFeed.ts](../src/hooks/useCommunityReportFeed.ts) handles network/feed failures explicitly and retains local-only operation when the feed is not configured or available. |

## Check 2: Graceful Fallbacks & Skeleton UI

| Status | Evidence |
| --- | --- |
| Pass | [useCivicStore.ts](../src/store/useCivicStore.ts) persists community feed reports and merges them with local/demo data; received reports remain available when offline. |
| Pass | [App.tsx](../App.tsx) displays connection/feed state and retains local reports during disconnection. |
| Pass | [LoadingSkeleton.tsx](../src/components/LoadingSkeleton.tsx), [App.tsx](../App.tsx), and [CivicMapSection.tsx](../src/components/CivicMapSection.tsx) provide animated hydration/list placeholders and a map-loading placeholder. |
| Pass | [SUPABASE_REALTIME_SETUP.md](./SUPABASE_REALTIME_SETUP.md) documents optional setup, anonymous access boundaries, privacy scope, setup risks, and local fallback. |

## Check 3: Unsubscribe & Cleanup

| Status | Evidence |
| --- | --- |
| Pass | [CategoryFilterBar.tsx](../src/components/CategoryFilterBar.tsx) unsubscribes the debounced `switchMap` search stream in its effect cleanup; [searchPipeline.ts](../src/utils/searchPipeline.ts) cancels stale searches. |
| Pass | [useCommunityReportFeed.ts](../src/hooks/useCommunityReportFeed.ts) removes the NetInfo listener, clears retry timers, closes the Realtime channel, and clears its in-memory publish queue on unmount. |
| Pass | [LoadingSkeleton.tsx](../src/components/LoadingSkeleton.tsx) cancels its Reanimated loop on unmount. |
| Pass | [useLocationTracking.ts](../src/hooks/useLocationTracking.ts) and [CivicMapSection.tsx](../src/components/CivicMapSection.tsx) keep their GPS/WebView lifecycle cleanup. |

## Profiling results

| Device / test condition | Frame-time or FPS result | Notes |
| --- | --- | --- |
|  |  |  |

Profiling values are intentionally blank until measured on a physical device.
Automated tests and static inspection do not establish 60 FPS or prove the
absence of every native memory leak. New native dependencies require a later
approved EAS build for device validation.
