import { create } from 'zustand';

import type { Lecture } from '@/features/lectures/lecture.types';

// The live playback session: what's loaded and what the audio is doing right now.
// Not persisted, so every launch starts with nothing loaded (and no mini player).
// Resume points that must survive a restart live in listening-history.store.ts instead.
//
// This store holds data and plain setters only. It never imports expo-audio: the engine
// (audio-engine.ts) controls the player, and PlayerStatusBridge copies the player's status in.

// Where the queue came from. Shown as "Playing from …" and on the lock screen.
export type QueueSource =
  | { kind: 'latest' }
  | { kind: 'event'; eventSlug: string; eventTitle: string }
  | { kind: 'search'; query: string };

// Where Now Playing is heading: 'open' or 'closed'. Written only by open-now-playing.ts; the Now
// Playing panel animates to it. There are no in-between states: a spring can be grabbed or turned
// around at any time, and the store already holds where it is going.
export type NowPlayingPresentation = 'closed' | 'open';

// The part of expo-audio's status the UI needs. Written by PlayerStatusBridge only.
export type MirroredStatus = {
  isPlaying: boolean;
  // Waiting for audio data in order to play. Not true while paused, even when expo-audio says
  // it is buffering then (see isBufferingToPlay in the bridge).
  isBuffering: boolean;
  isLoaded: boolean;
  positionSec: number;
  durationSec: number;
};

type PlayerData = MirroredStatus & {
  // The lectures the user chose to play, in data order. The one place where query data is
  // copied: it's a snapshot the user picked, not a cache.
  queue: Lecture[];
  // null when nothing is loaded.
  currentIndex: number | null;
  source: QueueSource | null;
  // True once the last lecture of the queue has finished. The mini player leaves, but Now
  // Playing keeps showing the lecture.
  hasQueueEnded: boolean;
  // The lecture whose audio didn't load (no connection, a bad file), or null. expo-audio reports
  // a failure in one status update only (the next one says "no error" again), so it's kept here.
  // It names the lecture, not just "failed", so a failure can never show on another lecture:
  // read it through selectHasAudioFailed. Written by PlayerStatusBridge (a failure, a recovery)
  // and cleared by the engine every time it loads a lecture.
  failedLectureSlug: string | null;
  // While it is 'open', the mini player is covered and most requests are ignored
  // (open-now-playing.ts says which).
  nowPlayingPresentation: NowPlayingPresentation;
};

type PlayerSetters = {
  startQueue: (queue: Lecture[], startIndex: number, source: QueueSource) => void;
  setCurrentIndex: (index: number | null) => void;
  applyStatus: (status: MirroredStatus) => void;
  // A lecture starts loading: forget the previous lecture's status, so nothing shows its times.
  resetStatusForNewLecture: (startPositionSec: number) => void;
  setHasQueueEnded: (hasQueueEnded: boolean) => void;
  setNowPlayingPresentation: (presentation: NowPlayingPresentation) => void;
  // Marks the loaded lecture as failed.
  reportAudioFailure: () => void;
  clearAudioFailure: () => void;
};

export type PlayerState = PlayerData & PlayerSetters;

// Exported so tests can reset the store to exactly this.
export const initialPlayerState: PlayerData = {
  queue: [],
  currentIndex: null,
  source: null,
  isPlaying: false,
  isBuffering: false,
  isLoaded: false,
  positionSec: 0,
  durationSec: 0,
  hasQueueEnded: false,
  failedLectureSlug: null,
  nowPlayingPresentation: 'closed',
};

export const usePlayerStore = create<PlayerState>()((set) => ({
  ...initialPlayerState,

  startQueue: (queue, startIndex, source) => {
    set({ queue, currentIndex: startIndex, source });
  },

  setCurrentIndex: (index) => {
    set({ currentIndex: index });
  },

  applyStatus: (status) => {
    set({
      isPlaying: status.isPlaying,
      isBuffering: status.isBuffering,
      isLoaded: status.isLoaded,
      positionSec: status.positionSec,
      durationSec: status.durationSec,
    });
  },

  // Written by the engine as it loads a lecture, before the player has said anything about it.
  // The position is where the lecture will start (its resume point, or 0). The length is unknown
  // (0) until the audio reports it; until then the seek bar shows the lecture's listed duration.
  resetStatusForNewLecture: (startPositionSec) => {
    set({
      isPlaying: false,
      isBuffering: false,
      isLoaded: false,
      positionSec: startPositionSec,
      durationSec: 0,
    });
  },

  setHasQueueEnded: (hasQueueEnded) => {
    set({ hasQueueEnded });
  },

  setNowPlayingPresentation: (presentation) => {
    set({ nowPlayingPresentation: presentation });
  },

  reportAudioFailure: () => {
    set((state) => {
      const lecture = selectCurrentLecture(state);
      if (lecture === null) {
        return {};
      }
      return { failedLectureSlug: lecture.slug };
    });
  },

  clearAudioFailure: () => {
    set({ failedLectureSlug: null });
  },
}));

// ---------- Selectors: values calculated from the state, never stored ----------

// The loaded lecture, or null when nothing is loaded.
export function selectCurrentLecture(state: PlayerState): Lecture | null {
  if (state.currentIndex === null) {
    return null;
  }
  const lecture = state.queue[state.currentIndex];
  if (lecture === undefined) {
    return null;
  }
  return lecture;
}

// The loaded lecture's audio didn't load. Now Playing and the mini player say so and disable
// their controls; opening the lecture again loads it again.
export function selectHasAudioFailed(state: PlayerState): boolean {
  const lecture = selectCurrentLecture(state);
  if (lecture === null) {
    return false;
  }
  return state.failedLectureSlug === lecture.slug;
}

// "Latest lectures", the event title, or the search query in curly quotes.
export function selectSourceLabel(state: PlayerState): string {
  const source = state.source;
  if (source === null || source.kind === 'latest') {
    return 'Latest lectures';
  }
  if (source.kind === 'event') {
    return source.eventTitle;
  }
  return `“${source.query}”`;
}

// The loaded lecture's slug while the session is still going (playing, paused, loading,
// buffering or failed). Null when nothing is loaded or the queue has ended.
// List rows and Continue listening use it to show the active look.
export function selectActiveLectureSlug(state: PlayerState): string | null {
  const lecture = selectCurrentLecture(state);
  if (lecture === null) {
    return null;
  }
  if (state.hasQueueEnded) {
    return null;
  }
  return lecture.slug;
}

// The mini player shows the active lecture, but only while Now Playing is closed. Visibility
// follows "a lecture is active", not "audio is playing", so the bar doesn't flicker on pause,
// buffering or between two lectures of a queue.
export function selectIsMiniPlayerVisible(state: PlayerState): boolean {
  const hasActiveLecture = selectActiveLectureSlug(state) !== null;
  const isClosed = state.nowPlayingPresentation === 'closed';
  return hasActiveLecture && isClosed;
}
