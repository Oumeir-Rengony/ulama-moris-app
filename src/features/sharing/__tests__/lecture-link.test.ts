import { fullLecture } from '@/test-utils/fixtures';

import { appPathForWebsiteLink, lectureShareText, lectureWebsiteUrl } from '../lecture-link';

describe('lectureWebsiteUrl', () => {
  it('points at the website lecture page on www', () => {
    expect(lectureWebsiteUrl('sacrifices-of-the-sahaba')).toBe('https://www.ulama-moris.org/audio/sacrifices-of-the-sahaba');
  });
});

describe('lectureShareText', () => {
  it('names the speaker when there is one', () => {
    expect(lectureShareText({ ...fullLecture, title: 'Patience', author: 'Mufti A' })).toBe('Patience by Mufti A');
  });

  it('is only the title without a speaker', () => {
    expect(lectureShareText({ ...fullLecture, title: 'Patience', author: undefined })).toBe('Patience');
  });
});

describe('appPathForWebsiteLink', () => {
  it('sends a website lecture link to the deep-link entry', () => {
    expect(appPathForWebsiteLink('https://www.ulama-moris.org/audio/patience')).toBe('/player?slug=patience');
  });

  it('accepts the bare domain and a bare path', () => {
    expect(appPathForWebsiteLink('https://ulama-moris.org/audio/patience')).toBe('/player?slug=patience');
    expect(appPathForWebsiteLink('/audio/patience')).toBe('/player?slug=patience');
  });

  it("accepts the app's own scheme and development links", () => {
    expect(appPathForWebsiteLink('ulamamoris:///audio/patience')).toBe('/player?slug=patience');
    expect(appPathForWebsiteLink('exp://127.0.0.1:8081/--/audio/patience')).toBe('/player?slug=patience');
  });

  it('ignores a query string or a trailing fragment', () => {
    expect(appPathForWebsiteLink('https://www.ulama-moris.org/audio/patience?utm=wa#top')).toBe('/player?slug=patience');
  });

  it('leaves other links alone', () => {
    expect(appPathForWebsiteLink('https://www.ulama-moris.org/events/sahaba')).toBeNull();
    expect(appPathForWebsiteLink('https://www.ulama-moris.org/audio/')).toBeNull();
    expect(appPathForWebsiteLink('ulamamoris:///player?slug=patience')).toBeNull();
    expect(appPathForWebsiteLink('/player?slug=patience')).toBeNull();
    expect(appPathForWebsiteLink('https://www.ulama-moris.org/audio/%ZZ')).toBeNull();
  });
});
