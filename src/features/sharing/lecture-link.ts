import type { Lecture } from '@/features/lectures/lecture.types';

// Shared links go to the website's lecture page. Always www: the bare domain answers with a
// redirect, and iOS never follows a redirect when it checks which app may open a domain's links.
// The same host is listed in app.json (associatedDomains, intentFilters).
const WEBSITE_ORIGIN = 'https://www.ulama-moris.org';

// The website's lecture pages are /audio/<slug>. The app claims only these paths.
const LECTURE_PATH_PREFIX = '/audio/';

export function lectureWebsiteUrl(slug: string): string {
  return `${WEBSITE_ORIGIN}${LECTURE_PATH_PREFIX}${encodeURIComponent(slug)}`;
}

// The text that goes with the link. The preview card (title, image) comes from the website page.
export function lectureShareText(lecture: Lecture): string {
  if (lecture.author === undefined) {
    return lecture.title;
  }
  return `${lecture.title} by ${lecture.author}`;
}

// An opened lecture link becomes the app's deep-link entry, /player?slug=<slug>. Returns null for
// any other link, which the app then routes as it is.
//
// Only the path is checked, not the host: the phone hands the app only links it may open. They
// come as https://www.ulama-moris.org/audio/<slug> (a tapped website link), as
// ulamamoris:///audio/<slug>, or in development as exp://<computer>/--/audio/<slug>.
export function appPathForWebsiteLink(link: string): string | null {
  let url: URL;
  try {
    // The base only fills in a bare path ("/audio/…"); a full link keeps its own host.
    url = new URL(link, WEBSITE_ORIGIN);
  } catch {
    return null;
  }

  let pathname = url.pathname;
  // Development links put the app's own path after "/--".
  const developmentPrefix = '/--';
  if (pathname.startsWith(`${developmentPrefix}/`)) {
    pathname = pathname.slice(developmentPrefix.length);
  }

  if (!pathname.startsWith(LECTURE_PATH_PREFIX)) {
    return null;
  }

  const encodedSlug = pathname.slice(LECTURE_PATH_PREFIX.length);
  const hasSingleSegment = encodedSlug !== '' && !encodedSlug.includes('/');
  if (!hasSingleSegment) {
    return null;
  }

  let slug: string;
  try {
    slug = decodeURIComponent(encodedSlug);
  } catch {
    // A malformed escape ("%ZZ"). A throw here would reach Expo Router's link handling.
    return null;
  }
  return `/player?slug=${encodeURIComponent(slug)}`;
}
