import { appPathForWebsiteLink } from '@/features/sharing/lecture-link';

// Every link the OS opens the app with passes through here first (native only). A lecture link
// (https://www.ulama-moris.org/audio/<slug>, a shared website link) is sent to the deep-link
// entry, /player. Anything else is routed as it is.
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const lecturePath = appPathForWebsiteLink(path);
  if (lecturePath !== null) {
    return lecturePath;
  }
  return path;
}
