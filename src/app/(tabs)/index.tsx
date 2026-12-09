import { StatusBar } from 'expo-status-bar';
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import {
  SectionList,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type SectionListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeLecturesBar, HomeListHeader } from '@/components/HomeListHeader';
import { LectureRow, type LectureRowState } from '@/components/LectureRow';
import { LoadingFooter, SkeletonRow } from '@/components/Skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { LoadMoreError } from '@/components/ui/load-more-error';
import { QueryBoundary } from '@/features/api/query-boundary';
import { errorAnnouncement, errorCardMessage, loadMoreErrorMessage } from '@/features/errors/error-copy';
import { lectureRowMetaLabel } from '@/features/lectures/lecture-labels';
import { defaultLectureSeries, lectureSeries } from '@/features/lectures/lecture-series';
import type { Lecture, LectureSeries } from '@/features/lectures/lecture.types';
import { joinLecturePages } from '@/features/lectures/lectures.api';
import { useLatestLecturesQuery } from '@/features/lectures/lectures.queries';
import { pickSeriesSwitchOffset } from '@/features/lectures/series-switch-offset';
import { ContinueListeningSection } from '@/features/player/continue-listening-section';
import { openNowPlaying } from '@/features/player/open-now-playing';
import { selectActiveLectureSlug, usePlayerStore } from '@/features/player/player.store';
import { useTabBarHeight } from '@/features/player/tab-bar-height';
import { useMiniPlayerSpace } from '@/features/player/use-mini-player-space';
import { openSearch } from '@/features/search/open-search';
import { useAnnouncement } from '@/hooks/use-announcement';
import { useRetry } from '@/hooks/use-retry';

const seriesLabels = lectureSeries.map((series) => series.label);

function seriesLabelFor(key: LectureSeries): string {
  for (const series of lectureSeries) {
    if (series.key === key) {
      return series.label;
    }
  }
  return key;
}

function seriesKeyFor(label: string): LectureSeries | undefined {
  for (const series of lectureSeries) {
    if (series.label === label) {
      return series.key;
    }
  }
  return undefined;
}

// "81 lectures", "1 lecture".
function lectureCountText(total: number): string {
  if (total === 1) {
    return '1 lecture';
  }
  return `${total} lectures`;
}

const bottomSpacing = 24;

function handleSearchPress() {
  openSearch('lectures');
}

function lectureKey(lecture: Lecture) {
  return lecture.slug;
}

function RowGap() {
  return <View className="h-2.5" />;
}

function LoadingMoreFooter() {
  return (
    <View className="gap-2.5 px-gutter pt-2.5">
      <SkeletonRow variant="lecture" />
      <LoadingFooter label="Loading more lectures" />
    </View>
  );
}

// The first page of a series is loading: placeholder rows where the lectures will be.
// TODO(design): no full-screen Home skeleton is designed; these are the list's skeleton rows.
function FirstPageLoading() {
  return (
    <View className="gap-2.5 px-gutter" accessibilityLabel="Loading lectures">
      <SkeletonRow variant="lecture" />
      <SkeletonRow variant="lecture" />
      <SkeletonRow variant="lecture" />
    </View>
  );
}

// TODO(design): the empty-series card isn't designed.
function NoLecturesInSeries({ seriesLabel }: { seriesLabel: string }) {
  return (
    <View className="px-gutter">
      <EmptyState title={`No ${seriesLabel} lectures yet`} message="Try another series." />
    </View>
  );
}

function pickRowState(slug: string, activeLectureSlug: string | null, isPlaying: boolean): LectureRowState {
  if (slug !== activeLectureSlug) {
    return 'idle';
  }
  if (isPlaying) {
    return 'active-playing';
  }
  return 'active-paused';
}

type SeriesScrollOffsets = Record<LectureSeries, number>;

function createSeriesScrollOffsets(): SeriesScrollOffsets {
  return { local: 0, guest: 0, 'islahi-majlis': 0 };
}

// Where one series' list sits on Home. Every series that has been opened keeps its own list
// mounted; only the selected one is shown.
type SeriesListPlacement = {
  series: LectureSeries;
  isShown: boolean;
  // Where this list should sit when it appears: HomeScreen sets it just before showing it.
  readScrollOffset: () => number;
  // The shown list reports how far it is scrolled, so a switch knows where the chips are.
  saveScrollOffset: (offset: number) => void;
  // Tall enough that the chips can always be scrolled to the top, even in a short series. Without
  // it a short list would cap the offset, and the chips would move when switching to it.
  minContentHeight: number;
  // The height of the header above "Latest lectures": the offset at which it and the chips stick.
  onHeaderHeightChange: (height: number) => void;
};

type HomeListProps = {
  placement: SeriesListPlacement;
  lectures: Lecture[];
  // "81 lectures". Left out until the first page has loaded.
  lectureCountLabel?: string;
  onSeriesPress: (label: string) => void;
  // In place of the rows when there are none: the skeleton, the error card or the empty card.
  emptyList?: ReactElement;
  // Under the rows: the next page loading or failed.
  footer?: ReactElement;
  onEndReached?: () => void;
};

// One series' Home list as it looks in every state: the header (greeting, search, Continue
// listening), which scrolls away, then "Latest lectures" with the series chips, which stick to the
// top, then the lecture rows, or `emptyList` when there are none.
function HomeList({
  placement,
  lectures,
  lectureCountLabel,
  onSeriesPress,
  emptyList,
  footer,
  onEndReached,
}: HomeListProps) {
  const { series, isShown, readScrollOffset, saveScrollOffset, minContentHeight, onHeaderHeightChange } = placement;
  const listRef = useRef<SectionList<Lecture>>(null);
  const miniPlayerSpace = useMiniPlayerSpace();
  const tabBarHeight = useTabBarHeight();
  // Read once here and passed to the rows, rather than each row subscribing to the store.
  const activeLectureSlug = usePlayerStore(selectActiveLectureSlug);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  // Where the list starts, read once when it is created. Given to the native scroll view as its
  // starting offset: on Android, a scrollTo on a list that has just been created arrives after
  // its first frame, which showed the top of Home for an instant on a series' first switch.
  const [offsetWhenCreated] = useState(readScrollOffset);

  // When the list appears (mounted, or shown again after another series), put it at the offset
  // HomeScreen chose, so the chips stay where they were. A layout effect, so it happens before
  // the list is painted at its old offset.
  useLayoutEffect(() => {
    if (!isShown) {
      return;
    }
    const offset = readScrollOffset();
    listRef.current?.getScrollResponder()?.scrollTo({ x: 0, y: offset, animated: false });
    // Only when it appears, not when HomeScreen re-renders with new functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShown]);

  // A hidden list keeps its saved offset: only the shown one records where it is.
  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!isShown) {
      return;
    }
    saveScrollOffset(event.nativeEvent.contentOffset.y);
  }

  function handleHeaderLayout(event: LayoutChangeEvent) {
    if (!isShown) {
      return;
    }
    onHeaderHeightChange(event.nativeEvent.layout.height);
  }

  function renderLectureRow({ item }: SectionListRenderItemInfo<Lecture>) {
    // The row body opens Now Playing. The play button also resumes the lecture if it's the
    // loaded one and paused.
    function handleOpen() {
      openNowPlaying({ lecture: item, queue: lectures, source: { kind: 'latest' }, resumeIfPaused: false });
    }

    function handlePlayPress() {
      openNowPlaying({ lecture: item, queue: lectures, source: { kind: 'latest' }, resumeIfPaused: true });
    }

    return (
      <View className="px-gutter">
        <LectureRow
          title={item.title}
          author={item.author}
          metaLabel={lectureRowMetaLabel(item)}
          state={pickRowState(item.slug, activeLectureSlug, isPlaying)}
          onPress={handleOpen}
          onPlayPress={handlePlayPress}
        />
      </View>
    );
  }

  // This list belongs to one series, so its own series is the selected chip.
  function renderLecturesBar() {
    return (
      <HomeLecturesBar
        lectureCountLabel={lectureCountLabel}
        seriesLabels={seriesLabels}
        selectedSeriesLabel={seriesLabelFor(series)}
        onSeriesPress={onSeriesPress}
      />
    );
  }

  // A section list draws its footer even with no rows (its empty component never shows while
  // the section header is there), so the skeleton, error and empty cards go in the footer too.
  function renderSectionFooter() {
    if (lectures.length === 0) {
      return emptyList ?? null;
    }
    return footer ?? null;
  }

  const sections = [{ key: series, data: lectures }];

  return (
    <SectionList
      ref={listRef}
      contentOffset={{ x: 0, y: offsetWhenCreated }}
      sections={sections}
      renderItem={renderLectureRow}
      // The rows' look depends on the player, which isn't part of `sections`.
      extraData={`${activeLectureSlug}:${isPlaying}`}
      keyExtractor={lectureKey}
      ItemSeparatorComponent={RowGap}
      ListHeaderComponent={
        <View onLayout={handleHeaderLayout}>
          <HomeListHeader
            continueListening={<ContinueListeningSection queue={lectures} />}
            onSearchPress={handleSearchPress}
          />
        </View>
      }
      renderSectionHeader={renderLecturesBar}
      // Android's default is off.
      stickySectionHeadersEnabled
      renderSectionFooter={renderSectionFooter}
      onScroll={handleScroll}
      scrollEventThrottle={16}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      // The screen owns the top inset (on its container, so the stuck chips sit below the status
      // bar). The tab bar below the screen owns the bottom inset. The list adds normal spacing,
      // plus room for the floating mini player so the last row scrolls clear of it.
      contentContainerStyle={{
        paddingBottom: bottomSpacing + tabBarHeight + miniPlayerSpace,
        minHeight: minContentHeight,
        width: '100%',
        maxWidth: 600,
        alignSelf: 'center',
      }}
    />
  );
}

type HomeSeriesProps = {
  placement: SeriesListPlacement;
  onSeriesPress: (label: string) => void;
};

// The series' first page is loading (the QueryBoundary shows this while the query suspends).
function HomeLoading({ placement, onSeriesPress }: HomeSeriesProps) {
  return <HomeList placement={placement} lectures={[]} onSeriesPress={onSeriesPress} emptyList={<FirstPageLoading />} />;
}

type HomeLoadErrorProps = HomeSeriesProps & {
  retry: () => void;
};

// The series' first page didn't load. "Try again" goes back to the skeleton while it reloads.
function HomeLoadError({ placement, onSeriesPress, retry }: HomeLoadErrorProps) {
  const title = 'Lectures didn’t load';
  const message = errorCardMessage;
  useAnnouncement(errorAnnouncement(title, message));

  return (
    <HomeList
      placement={placement}
      lectures={[]}
      onSeriesPress={onSeriesPress}
      emptyList={
        <View className="px-gutter">
          <ErrorCard title={title} message={message} isRetrying={false} onRetryPress={retry} />
        </View>
      }
    />
  );
}

// The series' lectures. Suspends until the first page has loaded; later pages load under the rows.
function HomeLoadedList({ placement, onSeriesPress }: HomeSeriesProps) {
  const lecturesQuery = useLatestLecturesQuery(placement.series);
  const { data, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = lecturesQuery;
  const nextPageRetry = useRetry(lecturesQuery, fetchNextPage);

  const loadedLectures = joinLecturePages(data.pages);
  // The total comes from the API; the app never counts. The first page's total is used:
  // past the last page the API reports 0.
  const lectureCountLabel = lectureCountText(data.pages[0].total);

  // After a failed page, scrolling doesn't ask again (no retry loops): only "Try again" does.
  function handleEndReached() {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
      fetchNextPage();
    }
  }

  // Under the rows: the next page loading, or the next page failed (the rows stay).
  let footer = undefined;
  let announcement: string | null = null;
  if (nextPageRetry.isRetrying || (isFetchNextPageError && !isFetchingNextPage)) {
    const title = 'More lectures didn’t load';
    const message = loadMoreErrorMessage;
    footer = (
      <View className="px-gutter pt-2.5">
        <LoadMoreError
          title={title}
          message={message}
          isRetrying={nextPageRetry.isRetrying}
          onRetryPress={nextPageRetry.retry}
        />
      </View>
    );
    if (!nextPageRetry.isRetrying) {
      announcement = errorAnnouncement(title, message);
    }
  } else if (isFetchingNextPage) {
    footer = <LoadingMoreFooter />;
  }
  useAnnouncement(announcement);

  return (
    <HomeList
      placement={placement}
      lectures={loadedLectures}
      lectureCountLabel={lectureCountLabel}
      onSeriesPress={onSeriesPress}
      emptyList={<NoLecturesInSeries seriesLabel={seriesLabelFor(placement.series)} />}
      footer={footer}
      onEndReached={handleEndReached}
    />
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  // Home always shows one series; every request sends it.
  const [selectedSeries, setSelectedSeries] = useState<LectureSeries>(defaultLectureSeries);
  // A series' list is mounted the first time its chip is tapped, then stays mounted (hidden while
  // another series is shown), so switching back keeps its rows, its loaded pages and its place.
  const [openedSeries, setOpenedSeries] = useState<LectureSeries[]>([defaultLectureSeries]);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const scrollOffsets = useRef<SeriesScrollOffsets>(createSeriesScrollOffsets());

  function handleSeriesPress(label: string) {
    const series = seriesKeyFor(label);
    if (series === undefined || series === selectedSeries) {
      return;
    }

    // Read by the list when it appears.
    scrollOffsets.current[series] = pickSeriesSwitchOffset({
      currentOffset: scrollOffsets.current[selectedSeries],
      targetSavedOffset: scrollOffsets.current[series],
      chipsStickAt: headerHeight,
    });

    setSelectedSeries(series);
    if (!openedSeries.includes(series)) {
      setOpenedSeries([...openedSeries, series]);
    }
  }

  function handleListsLayout(event: LayoutChangeEvent) {
    setListHeight(event.nativeEvent.layout.height);
  }

  const minContentHeight = headerHeight + listHeight;

  const seriesLists: ReactElement[] = [];
  for (const { key: series } of lectureSeries) {
    if (!openedSeries.includes(series)) {
      continue;
    }

    const isShown = series === selectedSeries;
    const placement: SeriesListPlacement = {
      series,
      isShown,
      readScrollOffset() {
        return scrollOffsets.current[series];
      },
      saveScrollOffset(offset: number) {
        scrollOffsets.current[series] = offset;
      },
      minContentHeight,
      onHeaderHeightChange: setHeaderHeight,
    };

    function renderLoadError(retry: () => void) {
      return <HomeLoadError placement={placement} onSeriesPress={handleSeriesPress} retry={retry} />;
    }

    // `hidden` (display: none) keeps a list mounted, with its scroll position, but takes it out of
    // the layout, the touches and the screen reader.
    // Each series has its own boundary: a series that hasn't loaded yet shows its skeleton rows
    // under the header, and a failed series shows its error card without touching the others.
    seriesLists.push(
      <View key={series} className={isShown ? 'flex-1' : 'hidden'}>
        <QueryBoundary
          loading={<HomeLoading placement={placement} onSeriesPress={handleSeriesPress} />}
          renderError={renderLoadError}
        >
          <HomeLoadedList placement={placement} onSeriesPress={handleSeriesPress} />
        </QueryBoundary>
      </View>,
    );
  }

  // The screen has no header, so it owns the top inset. It goes on the container rather than in
  // the lists, so the stuck chips sit below the status bar instead of under it.
  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <StatusBar style="auto" />
      <View className="flex-1" onLayout={handleListsLayout}>
        {seriesLists}
      </View>
    </View>
  );
}
