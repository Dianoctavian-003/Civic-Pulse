jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: jest.fn(),
    fetch: jest.fn(),
  },
}));

jest.mock('../src/services/reportFeed', () => ({
  createConfiguredReportFeed: jest.fn(),
}));

jest.mock('../src/services/documentVault', () => ({
  listVaultPhotos: jest.fn().mockResolvedValue([]),
}));

import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import React from 'react';
import { Text } from 'react-native';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import {
  CommunityReportFeedState,
  useCommunityReportFeed,
} from '../src/hooks/useCommunityReportFeed';
import {
  createConfiguredReportFeed,
  ReportFeedService,
} from '../src/services/reportFeed';
import { useCivicStore } from '../src/store/useCivicStore';
import { CommunityReport } from '../src/types/civic';

function FeedStatusProbe() {
  const { isOnline, feedStatus }: CommunityReportFeedState =
    useCommunityReportFeed();
  return <Text>{String(isOnline)}:{feedStatus}</Text>;
}

describe('useCommunityReportFeed integration', () => {
  it('loads cached reports, merges realtime inserts, retries on reconnect, and cleans up', async () => {
    const removeSubscription = jest.fn();
    const report: CommunityReport = {
      id: 'community-live-report',
      title: 'Lampu jalan mati',
      description: 'Lampu tidak menyala di persimpangan.',
      category: 'streetlight_out',
      severity: 'medium',
      status: 'pending',
      coordinate: { latitude: -7.8, longitude: 110.3 },
      reportedAt: '2026-12-24T06:00:00.000Z',
    };
    const cachedReport: CommunityReport = {
      ...report,
      id: 'community-cached-report',
    };
    let receiveReport: ((value: CommunityReport) => void) | undefined;
    let receiveStatus:
      | ((status: 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED') => void)
      | undefined;
    let networkListener: ((state: NetInfoState) => void) | undefined;
    const removeNetworkListener = jest.fn();
    const service: ReportFeedService = {
      fetchReports: jest.fn().mockResolvedValue([cachedReport]),
      subscribe: jest.fn((onReport, onStatus) => {
        receiveReport = onReport;
        receiveStatus = onStatus;
        onStatus('SUBSCRIBED');
        return removeSubscription;
      }),
      publishReport: jest.fn().mockResolvedValue(undefined),
    };

    jest.mocked(createConfiguredReportFeed).mockReturnValue(service);
    jest.mocked(NetInfo.fetch).mockResolvedValue({
      type: 'unknown',
      isConnected: true,
      isInternetReachable: null,
      details: null,
    } as NetInfoState);
    jest.mocked(NetInfo.addEventListener).mockImplementation((listener) => {
      networkListener = listener;
      return removeNetworkListener;
    });
    useCivicStore.setState({ communityReports: [], reports: [] });

    const { unmount } = await render(<FeedStatusProbe />);
    await waitFor(() => {
      expect(screen.getByText('true:connected')).toBeTruthy();
      expect(service.fetchReports).toHaveBeenCalledTimes(1);
    });
    expect(
      useCivicStore
        .getState()
        .communityReports.map((item) => item.id)
    ).toContain(cachedReport.id);

    await act(async () => {
      receiveReport?.(report);
    });
    expect(
      useCivicStore
        .getState()
        .communityReports.map((item) => item.id)
    ).toContain(report.id);

    await act(async () => {
      receiveStatus?.('CHANNEL_ERROR');
    });
    expect(screen.getByText('true:retrying')).toBeTruthy();
    await act(async () => {
      networkListener?.({
        type: 'none',
        isConnected: false,
        isInternetReachable: false,
        details: null,
      } as NetInfoState);
    });
    expect(screen.getByText('false:offline')).toBeTruthy();

    await act(async () => {
      networkListener?.({
        type: 'unknown',
        isConnected: true,
        isInternetReachable: null,
        details: null,
      } as NetInfoState);
    });
    await waitFor(() =>
      expect(service.fetchReports).toHaveBeenCalledTimes(2)
    );

    await unmount();
    expect(removeSubscription).toHaveBeenCalled();
    expect(removeNetworkListener).toHaveBeenCalled();
  });
});
