import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Share from 'lucide-react-native/icons/share';
import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TrackInfo } from '@/components/NowPlaying/track-info';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { TrackInfoSkeleton } from '@/components/Skeleton';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { QueryBoundary } from '@/features/api/query-boundary';
import type { Lecture } from '@/features/lectures/lecture.types';
import { useLectureSuspenseQuery } from '@/features/lectures/lectures.queries';
import { canShareLinks, shareLecture } from '@/features/sharing/share-lecture';

import { fitArtworkSize, nowPlayingTrackInfo } from './now-playing-content';
import { NowPlayingControls } from './now-playing-controls';
import { NowPlayingProgress } from './now-playing-progress';
import { closeNowPlaying, openEventFromNowPlaying } from './open-now-playing';
import { selectCurrentLecture, selectSourceLabel, usePlayerStore } from './player.store';

const contentMaxWidth = 600;
// px-gutter on each side of the content column.
const sideGutters = 48;
// mt-2.5 above the artwork.
const artworkTopMargin = 10;
// Open ground left below the controls when the artwork has to shrink.
const spaceBelowControls = 16;

function ShareLectureButton() {
  const lecture = usePlayerStore(selectCurrentLecture);
  if (lecture === null || !canShareLinks()) {
    return null;
  }

  function handleSharePress() {
    if (lecture === null) {
      return;
    }
    // Share.share rejects only when the share sheet can't open; there is nothing to retry then.
    shareLecture(lecture).catch((error: unknown) => {
      console.warn('Sharing the lecture failed', error);
    });
  }

  return (
    <IconButton accessibilityLabel="Share lecture" tone="ghost" onPress={handleSharePress}>
      <Icon icon={Share} size={22} />
    </IconButton>
  );
}

function NowPlayingTopBar() {
  const sourceLabel = usePlayerStore(selectSourceLabel);

  return (
    <ScreenTopBar
      left={
        <IconButton accessibilityLabel="Minimise player" tone="ghost" onPress={closeNowPlaying}>
          <Icon icon={ChevronDown} size={24} />
        </IconButton>
      }
      center={
        <View className="items-center gap-0.5">
          <Text variant="caption" className="font-manrope-semibold text-fg-muted">
            Playing from
          </Text>
          <Text variant="bodySm" numberOfLines={1} className="font-manrope-bold">
            {sourceLabel}
          </Text>
        </View>
      }
      right={<ShareLectureButton />}
    />
  );
}

// Where the artwork sits, relative to Now Playing's top-left corner (which is the player card's).
export type ArtworkSlot = {
  x: number;
  y: number;
  size: number;
};

type NowPlayingViewProps = {
  // Reports where the (empty) artwork slot is: the player draws the one artwork over it, the same
  // one that sits in the bar's thumbnail.
  onArtworkSlotChange?: (slot: ArtworkSlot) => void;
};

// Now Playing's content: the top bar, the artwork slot, the track info, the seek bar and the
// controls. The player card renders it at full-screen size and paints the card colour behind it.
// It covers the whole screen, notch included, so it owns both insets.
export function NowPlayingView({ onArtworkSlotChange }: NowPlayingViewProps) {
  const insets = useSafeAreaInsets();
  const currentLecture = usePlayerStore(selectCurrentLecture);

  return (
    <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="w-full self-center" style={{ maxWidth: contentMaxWidth }}>
        <NowPlayingTopBar />
      </View>
      {currentLecture ? (
        <NowPlayingBody queuedLecture={currentLecture} onArtworkSlotChange={onArtworkSlotChange} />
      ) : null}
    </View>
  );
}

type BodyArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function LectureTrackInfo({ lecture }: { lecture: Lecture }) {
  const trackInfo = nowPlayingTrackInfo(lecture);

  let handleEventPress: (() => void) | undefined = undefined;
  const eventSlug = trackInfo.eventSlug;
  if (eventSlug !== undefined) {
    handleEventPress = () => {
      openEventFromNowPlaying(eventSlug);
    };
  }

  return (
    <TrackInfo
      title={lecture.title}
      author={lecture.author}
      venue={trackInfo.venue}
      dateLabel={trackInfo.dateLabel}
      topicLabel={trackInfo.topicLabel}
      topicCategory={trackInfo.topicCategory}
      eventTitle={trackInfo.eventTitle}
      onEventPress={handleEventPress}
    />
  );
}

// The track info from the lecture's detail record (topic, event). Suspends while it loads.
function DetailTrackInfo({ queuedLecture }: { queuedLecture: Lecture }) {
  const { data: detail } = useLectureSuspenseQuery(queuedLecture.slug);

  // The API no longer has this lecture: what the queue holds is still worth showing.
  if (detail === null) {
    return <LectureTrackInfo lecture={queuedLecture} />;
  }
  return <LectureTrackInfo lecture={detail} />;
}

type NowPlayingBodyProps = {
  // The lecture as the queue holds it (a list summary). Enough for the layout, the seek bar and
  // the controls, so they show at once; only the track info waits for the detail record.
  queuedLecture: Lecture;
  onArtworkSlotChange?: (slot: ArtworkSlot) => void;
};

function NowPlayingBody({ queuedLecture, onArtworkSlotChange }: NowPlayingBodyProps) {
  // A failed detail load is no reason for an error card here: the queue's copy has the title,
  // author and venue. A new lecture (resetKeys) tries the detail again.
  function renderDetailError() {
    return <LectureTrackInfo lecture={queuedLecture} />;
  }

  // The artwork's size depends on how much room the screen has, so two things are measured:
  // the body area, and the block under the artwork (whose height doesn't depend on it).
  const [bodyArea, setBodyArea] = useState<BodyArea | null>(null);
  const [belowArtworkHeight, setBelowArtworkHeight] = useState<number | null>(null);

  function handleBodyLayout(event: LayoutChangeEvent) {
    const { x, y, width, height } = event.nativeEvent.layout;
    setBodyArea({ x, y, width, height });
  }

  function handleBelowArtworkLayout(event: LayoutChangeEvent) {
    setBelowArtworkHeight(event.nativeEvent.layout.height);
  }

  let artworkSize: number | null = null;
  if (bodyArea !== null && belowArtworkHeight !== null) {
    const columnWidth = Math.min(bodyArea.width, contentMaxWidth) - sideGutters;
    artworkSize = fitArtworkSize({
      availableWidth: columnWidth,
      availableHeight: bodyArea.height,
      heightOfEverythingElse: artworkTopMargin + belowArtworkHeight + spaceBelowControls,
    });
  }

  // The slot's place, from the numbers that lay it out: the column is centred in the body and the
  // slot is centred in the column, artworkTopMargin below the body's top. Measured sizes only
  // change with the screen or the text size, so this runs rarely, never during a drag.
  let slotX: number | null = null;
  let slotY: number | null = null;
  if (bodyArea !== null && artworkSize !== null) {
    slotX = bodyArea.x + (bodyArea.width - artworkSize) / 2;
    slotY = bodyArea.y + artworkTopMargin;
  }

  useEffect(() => {
    if (slotX === null || slotY === null || artworkSize === null) {
      return;
    }
    onArtworkSlotChange?.({ x: slotX, y: slotY, size: artworkSize });
  }, [slotX, slotY, artworkSize, onArtworkSlotChange]);

  // A plain View, not a ScrollView: the artwork shrinks so everything fits.
  return (
    <View className="flex-1 overflow-hidden" onLayout={handleBodyLayout}>
      <View className="w-full self-center px-gutter" style={{ maxWidth: contentMaxWidth }}>
        <View className="mt-2.5 items-center">
          {artworkSize !== null ? (
            // Empty: the player draws the artwork over it.
            <View testID="now-playing-artwork-slot" style={{ width: artworkSize, height: artworkSize }} />
          ) : null}
        </View>

        <View onLayout={handleBelowArtworkLayout}>
          <View style={{ marginTop: 20 }}>
            <QueryBoundary
              loading={<TrackInfoSkeleton />}
              renderError={renderDetailError}
              resetKeys={[queuedLecture.slug]}
            >
              <DetailTrackInfo queuedLecture={queuedLecture} />
            </QueryBoundary>
          </View>
          {/* Only the seek bar (or its error row) and the controls follow the player, so the rest
              doesn't re-render with the position. */}
          <View className="mt-[18px]">
            <NowPlayingProgress dataDuration={queuedLecture.duration} />
          </View>
          <View className="mt-[18px]">
            <NowPlayingControls />
          </View>
        </View>
      </View>
    </View>
  );
}
