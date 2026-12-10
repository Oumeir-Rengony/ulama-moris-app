// Now Playing while the lecture's detail record loads: the controls show at once, the track info
// is a skeleton until the detail arrives, and a failed or missing detail falls back to the
// lecture the queue holds.
import { screen } from '@testing-library/react-native';

import { NowPlayingView } from '@/features/player/now-playing-view';
import { initialPlayerState, usePlayerStore } from '@/features/player/player.store';
import { answerFetchWith, apiLecture, failFetchWithNoConnection, testApiBaseUrl } from '@/test-utils/fake-fetch';
import { latestSource, queueOfThree } from '@/test-utils/fixtures';
import { renderWithProviders } from '@/test-utils/render-with-providers';

jest.mock('@/features/player/audio-engine', () => ({
  toggle: jest.fn(),
  seek: jest.fn(),
  skipBack15: jest.fn(),
  skipForward15: jest.fn(),
}));
jest.mock('@/features/player/open-now-playing', () => ({
  closeNowPlaying: jest.fn(),
  openEventFromNowPlaying: jest.fn(),
}));

const queuedLecture = queueOfThree[0];

// Every request waits for ever, so the detail stays loading.
function neverAnswerFetch() {
  process.env.EXPO_PUBLIC_API_URL = testApiBaseUrl;
  global.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;
}

beforeEach(() => {
  usePlayerStore.setState(initialPlayerState);
  usePlayerStore.getState().startQueue(queueOfThree, 0, latestSource);
});

describe('NowPlayingView', () => {
  it('shows a skeleton for the track info, and the controls at once, while the detail loads', async () => {
    neverAnswerFetch();
    await renderWithProviders(<NowPlayingView />);

    expect(screen.getByLabelText('Loading lecture details')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: queuedLecture.title })).not.toBeOnTheScreen();
    // The audio hasn't loaded either, so play/pause shows it is loading.
    expect(screen.getByRole('button', { name: 'Loading' })).toBeOnTheScreen();
  });

  it('shows the detail record once it has loaded', async () => {
    answerFetchWith(() => ({ status: 200, body: apiLecture({ title: 'Title from the detail' }) }));
    await renderWithProviders(<NowPlayingView />);

    expect(await screen.findByRole('header', { name: 'Title from the detail' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Loading lecture details')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Open event: The Sahaba Radiyyallahu Anhum' })).toBeOnTheScreen();
  });

  it("shows the queue's lecture when the detail doesn't load", async () => {
    failFetchWithNoConnection();
    await renderWithProviders(<NowPlayingView />);

    expect(await screen.findByRole('header', { name: queuedLecture.title })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Loading lecture details')).not.toBeOnTheScreen();
  });

  it("shows the queue's lecture when the API no longer has it", async () => {
    answerFetchWith(() => ({ status: 404, body: { error: 'Not found' } }));
    await renderWithProviders(<NowPlayingView />);

    expect(await screen.findByRole('header', { name: queuedLecture.title })).toBeOnTheScreen();
  });
});
