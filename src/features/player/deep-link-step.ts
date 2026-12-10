import type { Lecture } from '@/features/lectures/lecture.types';

// What the /player deep link (and a reminder tap) does next.
// - wait: the linked lecture is still being fetched.
// - load-linked: the link names a lecture other than the loaded one, and it has arrived: load it
//   in place of the loaded one.
// - show-loaded: the loaded lecture is the one to show (the link names it, or names nothing).
// - leave: there is nothing to show (no lecture, or the linked one doesn't exist or didn't load).
export type DeepLinkStep = 'wait' | 'load-linked' | 'show-loaded' | 'leave';

type DeepLinkInput = {
  // The lecture the link names, or undefined when it names none.
  linkedSlug: string | undefined;
  // The lecture in the player, or null when nothing is loaded.
  loadedSlug: string | null;
  // The linked lecture from the API: undefined while it loads, null when it doesn't exist.
  linkedLecture: Lecture | null | undefined;
  hasFetchFailed: boolean;
};

export function pickDeepLinkStep({ linkedSlug, loadedSlug, linkedLecture, hasFetchFailed }: DeepLinkInput): DeepLinkStep {
  if (linkedSlug === undefined) {
    if (loadedSlug !== null) {
      return 'show-loaded';
    }
    return 'leave';
  }

  if (linkedSlug === loadedSlug) {
    return 'show-loaded';
  }

  if (linkedLecture) {
    return 'load-linked';
  }

  // The linked lecture doesn't exist, or couldn't be fetched (offline). Opening the loaded
  // lecture instead would show something the user didn't ask for.
  const isGone = linkedLecture === null;
  if (isGone || hasFetchFailed) {
    return 'leave';
  }

  return 'wait';
}
