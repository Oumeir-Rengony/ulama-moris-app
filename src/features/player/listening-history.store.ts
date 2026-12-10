import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Lecture } from '@/features/lectures/lecture.types';

// What must survive a restart: where each unfinished lecture was left, and which lecture was
// played last.
//
// Kept apart from player.store.ts on purpose. Zustand's `persist` writes to storage after
// EVERY `set`; `partialize` only chooses what is written, not when. The player store changes
// four times a second while audio plays, so it must not be persisted. This store changes only
// at checkpoints (start, pause, seek, track change, every ~10 s, app background, stop, finish).

type ListeningHistoryData = {
  // Resume point in seconds, by lecture slug. Only unfinished lectures have one.
  progressById: Record<string, number>;
  // The lecture whose resume point was saved most recently, while it is unfinished. Feeds
  // Continue listening: null hides the card (nothing played yet, or the last one was finished).
  // A plain object can't say which key was written last, so it's stored.
  lastPlayedSlug: string | null;
  // When that lecture's resume point was saved (milliseconds since 1970), so the continue
  // listening reminder can be timed from the last listen. null whenever lastPlayedSlug is null.
  lastPlayedAt: number | null;
  // That lecture's title and clock duration ("35:48"), kept so the reminders can be rebuilt
  // when the app goes to the background without fetching the lecture (which fails offline).
  // null whenever lastPlayedSlug is null; the duration is also null when it's unknown.
  lastPlayedTitle: string | null;
  lastPlayedDuration: string | null;
  // The whole lecture as it was when last played, so Continue listening can show it and play it
  // at launch without waiting for the API. null whenever lastPlayedSlug is null, and in data
  // saved before this field existed (the card then waits for the API, as it used to).
  lastPlayedLecture: Lecture | null;
};

type ListeningHistorySetters = {
  saveProgress: (lecture: Lecture, positionSec: number) => void;
  markFinished: (slug: string) => void;
};

export type ListeningHistoryState = ListeningHistoryData & ListeningHistorySetters;

// Exported so tests can reset the store to exactly this.
export const initialListeningHistoryState: ListeningHistoryData = {
  progressById: {},
  lastPlayedSlug: null,
  lastPlayedAt: null,
  lastPlayedTitle: null,
  lastPlayedDuration: null,
  lastPlayedLecture: null,
};

export const useListeningHistoryStore = create<ListeningHistoryState>()(
  persist(
    (set) => ({
      ...initialListeningHistoryState,

      // The app also saves when it goes to the background, even while paused. Only a position
      // that moved (or another lecture) counts as listening, so leaving the app doesn't move
      // lastPlayedAt.
      saveProgress: (lecture, positionSec) => {
        const slug = lecture.slug;
        set((state) => {
          const isSameLecture = state.lastPlayedSlug === slug;
          const hasPositionMoved = state.progressById[slug] !== positionSec;

          let lastPlayedAt = state.lastPlayedAt;
          if (!isSameLecture || hasPositionMoved || lastPlayedAt === null) {
            lastPlayedAt = Date.now();
          }

          return {
            progressById: { ...state.progressById, [slug]: positionSec },
            lastPlayedSlug: slug,
            lastPlayedAt,
            lastPlayedTitle: lecture.title,
            lastPlayedDuration: lecture.duration ?? null,
            lastPlayedLecture: lecture,
          };
        });
      },

      // A finished lecture starts from the beginning next time. If it was the last one played,
      // Continue listening hides until another lecture plays.
      markFinished: (slug) => {
        set((state) => {
          const progressById = { ...state.progressById };
          delete progressById[slug];

          if (state.lastPlayedSlug !== slug) {
            return { progressById };
          }

          return {
            progressById,
            lastPlayedSlug: null,
            lastPlayedAt: null,
            lastPlayedTitle: null,
            lastPlayedDuration: null,
            lastPlayedLecture: null,
          };
        });
      },
    }),
    {
      name: 'listening-history',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
