import { Platform, Share } from 'react-native';

import type { Lecture } from '@/features/lectures/lecture.types';

import { lectureShareText, lectureWebsiteUrl } from './lecture-link';

// The browser's share sheet (navigator.share) is missing in most desktop browsers. React Native
// Web's Share rejects there, so the share button isn't shown at all.
export function canShareLinks(): boolean {
  if (Platform.OS !== 'web') {
    return true;
  }
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

// Opens the system share sheet with the lecture's website link. The receiving app (WhatsApp,
// Notes…) builds the preview card from that page.
export async function shareLecture(lecture: Lecture): Promise<void> {
  const text = lectureShareText(lecture);
  const url = lectureWebsiteUrl(lecture.slug);

  // iOS takes the link as `url` (the share sheet shows its preview, and apps get text and link
  // apart). Android ignores `url`, so the link goes at the end of the message.
  if (Platform.OS === 'ios') {
    await Share.share({ message: text, url });
    return;
  }
  await Share.share({ message: `${text}\n${url}`, title: lecture.title });
}
