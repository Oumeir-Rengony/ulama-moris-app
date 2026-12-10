import { router, useLocalSearchParams } from 'expo-router';

import PlayerDeepLink from '@/app/player';
import { useLectureQuery } from '@/features/lectures/lectures.queries';
import * as entryPoint from '@/features/player/open-now-playing';
import { initialPlayerState, usePlayerStore } from '@/features/player/player.store';
import { latestSource, queueOfThree } from '@/test-utils/fixtures';
import { renderWithProviders } from '@/test-utils/render-with-providers';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('@/features/lectures/lectures.queries', () => ({
  useLectureQuery: jest.fn(),
}));
jest.mock('@/features/player/open-now-playing', () => ({
  showNowPlayingFromDeepLink: jest.fn(),
  loadLectureFromDeepLink: jest.fn(),
}));

const [first] = queueOfThree;
const searchParams = jest.mocked(useLocalSearchParams);
const lectureQuery = jest.mocked(useLectureQuery);

// The query hook's result, reduced to what the screen reads.
function lectureQueryResult(lecture: typeof first | null | undefined, isError = false) {
  return { data: lecture, isError } as unknown as ReturnType<typeof useLectureQuery>;
}

function loadFirst() {
  usePlayerStore.getState().startQueue(queueOfThree, 0, latestSource);
}

beforeEach(() => {
  usePlayerStore.setState(initialPlayerState);
  jest.clearAllMocks();
  searchParams.mockReturnValue({});
  lectureQuery.mockReturnValue(lectureQueryResult(first));
  jest.mocked(router.canGoBack).mockReturnValue(true);
});

// The /player route is only the deep-link (and reminder-tap) entry: Now Playing itself is the panel
// in PlayerShell, tested in now-playing-panel.test.tsx.
describe('/player deep link', () => {
  it('with a lecture loaded: opens Now Playing, then steps out of the way', async () => {
    loadFirst();
    await renderWithProviders(<PlayerDeepLink />);

    expect(entryPoint.showNowPlayingFromDeepLink).toHaveBeenCalledTimes(1);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('opened cold (nothing to go back to): leaves for the tabs', async () => {
    jest.mocked(router.canGoBack).mockReturnValue(false);
    loadFirst();
    await renderWithProviders(<PlayerDeepLink />);

    expect(entryPoint.showNowPlayingFromDeepLink).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('a deep link with nothing loaded loads the linked lecture', async () => {
    searchParams.mockReturnValue({ slug: first.slug });
    await renderWithProviders(<PlayerDeepLink />);

    expect(lectureQuery).toHaveBeenCalledWith(first.slug);
    expect(entryPoint.loadLectureFromDeepLink).toHaveBeenCalledWith(first);
  });

  it('a deep link to another lecture than the loaded one loads it in its place', async () => {
    const third = queueOfThree[2];
    loadFirst();
    searchParams.mockReturnValue({ slug: third.slug });
    lectureQuery.mockReturnValue(lectureQueryResult(third));
    await renderWithProviders(<PlayerDeepLink />);

    expect(lectureQuery).toHaveBeenCalledWith(third.slug);
    expect(entryPoint.loadLectureFromDeepLink).toHaveBeenCalledWith(third);
  });

  it('a deep link to the loaded lecture opens it without fetching or loading anything', async () => {
    loadFirst();
    searchParams.mockReturnValue({ slug: first.slug });
    await renderWithProviders(<PlayerDeepLink />);

    expect(lectureQuery).toHaveBeenCalledWith(undefined);
    expect(entryPoint.loadLectureFromDeepLink).not.toHaveBeenCalled();
    expect(entryPoint.showNowPlayingFromDeepLink).toHaveBeenCalledTimes(1);
  });

  it('steps back when there is nothing to show', async () => {
    lectureQuery.mockReturnValue(lectureQueryResult(undefined));
    await renderWithProviders(<PlayerDeepLink />);

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(entryPoint.showNowPlayingFromDeepLink).not.toHaveBeenCalled();
  });

  it('steps back, leaving the loaded lecture alone, when the linked lecture does not exist', async () => {
    loadFirst();
    searchParams.mockReturnValue({ slug: 'no-such-lecture' });
    lectureQuery.mockReturnValue(lectureQueryResult(null));
    await renderWithProviders(<PlayerDeepLink />);

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(entryPoint.loadLectureFromDeepLink).not.toHaveBeenCalled();
    expect(entryPoint.showNowPlayingFromDeepLink).not.toHaveBeenCalled();
  });

  it('steps back when the linked lecture could not be fetched (offline)', async () => {
    searchParams.mockReturnValue({ slug: first.slug });
    lectureQuery.mockReturnValue(lectureQueryResult(undefined, true));
    await renderWithProviders(<PlayerDeepLink />);

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('opened cold with nothing to show: goes to the tabs', async () => {
    jest.mocked(router.canGoBack).mockReturnValue(false);
    searchParams.mockReturnValue({ slug: 'no-such-lecture' });
    lectureQuery.mockReturnValue(lectureQueryResult(null));
    await renderWithProviders(<PlayerDeepLink />);

    expect(router.replace).toHaveBeenCalledWith('/');
  });
});
