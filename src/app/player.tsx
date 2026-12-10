import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useLectureQuery } from '@/features/lectures/lectures.queries';
import { pickDeepLinkStep } from '@/features/player/deep-link-step';
import { loadLectureFromDeepLink, showNowPlayingFromDeepLink } from '@/features/player/open-now-playing';
import { selectCurrentLecture, usePlayerStore } from '@/features/player/player.store';

// Only for deep links (/player?slug=…) and reminder taps. Nothing in the app navigates here: Now
// Playing is a panel in PlayerShell (NowPlayingPanel). This route loads the linked lecture if it
// isn't the loaded one, opens the panel (it slides up, like every other open), and steps out of
// the way.
function leaveToTabs() {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/');
}

export default function PlayerDeepLink() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const loadedLecture = usePlayerStore(selectCurrentLecture);

  let linkedSlug: string | undefined = undefined;
  if (slug !== undefined && slug !== '') {
    linkedSlug = slug;
  }

  let loadedSlug: string | null = null;
  if (loadedLecture !== null) {
    loadedSlug = loadedLecture.slug;
  }

  // Fetched only when the link names a lecture that isn't the loaded one.
  let slugToFetch: string | undefined = undefined;
  if (linkedSlug !== undefined && linkedSlug !== loadedSlug) {
    slugToFetch = linkedSlug;
  }
  const linkedLectureQuery = useLectureQuery(slugToFetch);
  const linkedLecture = linkedLectureQuery.data;

  const step = pickDeepLinkStep({
    linkedSlug,
    loadedSlug,
    linkedLecture,
    hasFetchFailed: linkedLectureQuery.isError,
  });

  useEffect(() => {
    if (step === 'load-linked' && linkedLecture) {
      // Once it is loaded, the next render's step is show-loaded.
      loadLectureFromDeepLink(linkedLecture);
      return;
    }
    if (step === 'show-loaded') {
      showNowPlayingFromDeepLink();
      leaveToTabs();
      return;
    }
    if (step === 'leave') {
      leaveToTabs();
    }
  }, [step, linkedLecture]);

  // Shown for a frame or two while the lecture loads.
  return <View className="flex-1 bg-bg" />;
}
