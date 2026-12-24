import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createConfiguredReportFeed,
  type ReportFeedConnectionStatus,
} from '../services/reportFeed';
import { useCivicStore } from '../store/useCivicStore';
import type { CommunityReport } from '../types/civic';

type RemoteFeedStatus = 'connecting' | 'connected' | 'retrying';
type FeedStatus = RemoteFeedStatus | 'local-only' | 'offline';

function isOnlineState(state: NetInfoState): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

function getFeedError(status: ReportFeedConnectionStatus): Error {
  return new Error(`Report feed connection ended with ${status}.`);
}

export interface CommunityReportFeedState {
  isOnline: boolean | null;
  feedStatus: FeedStatus;
  publishLocalReport: (report: CommunityReport) => void;
}

export function useCommunityReportFeed(): CommunityReportFeedState {
  const service = useMemo(() => createConfiguredReportFeed(), []);
  const mergeCommunityReports = useCivicStore(
    (state) => state.mergeCommunityReports
  );
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [remoteFeedStatus, setRemoteFeedStatus] = useState<RemoteFeedStatus>(
    'connecting'
  );
  const feedStatus: FeedStatus = !service
    ? 'local-only'
    : isOnline === false
      ? 'offline'
      : remoteFeedStatus;
  const onlineRef = useRef(false);
  const publishQueueRef = useRef(new Map<string, CommunityReport>());
  const publishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const publishAttemptsRef = useRef(0);
  const isPublishingRef = useRef(false);
  const flushQueueRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    let active = true;
    const updateNetworkState = (state: NetInfoState) => {
      const nextIsOnline = isOnlineState(state);
      if (nextIsOnline && !onlineRef.current) {
        setRemoteFeedStatus('connecting');
      }
      onlineRef.current = nextIsOnline;
      setIsOnline(nextIsOnline);
    };
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (active) {
        updateNetworkState(state);
      }
    });

    void NetInfo.fetch()
      .then((state) => {
        if (active) {
          updateNetworkState(state);
        }
      })
      .catch((error: unknown) => {
        console.error('Unable to determine network connectivity.', error);
        if (active) {
          onlineRef.current = false;
          setIsOnline(false);
        }
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isOnline !== true) {
      return;
    }

    void flushQueueRef.current();
  }, [isOnline]);

  useEffect(() => {
    if (!service || isOnline !== true) {
      return;
    }

    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let removeSubscription: (() => void) | null = null;
    let retryAttempt = 0;

    const scheduleRetry = (error: Error) => {
      console.error('Community report feed is unavailable.', error);
      if (!active || retryTimer) {
        return;
      }
      setRemoteFeedStatus('retrying');
      const delayMs = Math.min(1000 * 2 ** retryAttempt, 30_000);
      retryAttempt += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        setRemoteFeedStatus('connecting');
        void connect();
      }, delayMs);
    };

    const handleSubscriptionStatus = (
      status: ReportFeedConnectionStatus,
      error?: Error
    ) => {
      if (!active) {
        return;
      }
      if (status === 'SUBSCRIBED') {
        retryAttempt = 0;
        setRemoteFeedStatus('connected');
      } else if (
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT' ||
        status === 'CLOSED'
      ) {
        removeSubscription?.();
        removeSubscription = null;
        scheduleRetry(error ?? getFeedError(status));
      }
    };

    const connect = async () => {
      try {
        const reports = await service.fetchReports();
        if (!active) {
          return;
        }
        mergeCommunityReports(reports);
        removeSubscription?.();
        removeSubscription = service.subscribe(
          (report) => {
            if (active) {
              mergeCommunityReports([report]);
            }
          },
          handleSubscriptionStatus
        );
      } catch (error) {
        if (active) {
          scheduleRetry(
            error instanceof Error
              ? error
              : new Error('Unable to load community reports.')
          );
        }
      }
    };

    void connect();
    return () => {
      active = false;
      if (retryTimer) {
        clearTimeout(retryTimer);
      }
      removeSubscription?.();
    };
  }, [isOnline, mergeCommunityReports, service]);

  const publishLocalReport = useCallback(
    (report: CommunityReport) => {
      if (!service) {
        return;
      }
      publishQueueRef.current.set(report.id, report);
      void flushQueueRef.current();
    },
    [service]
  );

  useEffect(() => {
    if (!service) {
      return;
    }

    let active = true;
    const publishQueue = publishQueueRef.current;

    const schedulePublishRetry = (error: unknown) => {
      console.error('Unable to publish a local community report.', error);
      if (!active || publishTimerRef.current) {
        return;
      }
      const delayMs = Math.min(
        1000 * 2 ** publishAttemptsRef.current,
        30_000
      );
      publishAttemptsRef.current += 1;
      publishTimerRef.current = setTimeout(() => {
        publishTimerRef.current = null;
        void flushQueueRef.current();
      }, delayMs);
    };

    flushQueueRef.current = async () => {
      if (
        !active ||
        !onlineRef.current ||
        isPublishingRef.current ||
        publishQueue.size === 0
      ) {
        return;
      }

      const next = publishQueue.entries().next();
      if (next.done) {
        return;
      }
      const [id, report] = next.value;
      isPublishingRef.current = true;

      try {
        await service.publishReport(report);
        publishQueue.delete(id);
        publishAttemptsRef.current = 0;
      } catch (error) {
        schedulePublishRetry(error);
      } finally {
        isPublishingRef.current = false;
      }

      if (
        active &&
        onlineRef.current &&
        !publishTimerRef.current &&
        publishQueue.size > 0
      ) {
        void flushQueueRef.current();
      }
    };

    return () => {
      active = false;
      if (publishTimerRef.current) {
        clearTimeout(publishTimerRef.current);
        publishTimerRef.current = null;
      }
      publishQueue.clear();
    };
  }, [service]);

  return { isOnline, feedStatus, publishLocalReport };
}
