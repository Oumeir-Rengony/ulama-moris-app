import { pickDeepLinkStep } from '@/features/player/deep-link-step';
import { queueOfThree } from '@/test-utils/fixtures';

const [first, second] = queueOfThree;

describe('pickDeepLinkStep', () => {
  it('a link to the loaded lecture shows it', () => {
    const step = pickDeepLinkStep({
      linkedSlug: first.slug,
      loadedSlug: first.slug,
      linkedLecture: undefined,
      hasFetchFailed: false,
    });
    expect(step).toBe('show-loaded');
  });

  it('a link to another lecture waits for it, then loads it', () => {
    const whileFetching = pickDeepLinkStep({
      linkedSlug: second.slug,
      loadedSlug: first.slug,
      linkedLecture: undefined,
      hasFetchFailed: false,
    });
    const onceFetched = pickDeepLinkStep({
      linkedSlug: second.slug,
      loadedSlug: first.slug,
      linkedLecture: second,
      hasFetchFailed: false,
    });
    expect(whileFetching).toBe('wait');
    expect(onceFetched).toBe('load-linked');
  });

  it('a link with nothing loaded loads the linked lecture', () => {
    const step = pickDeepLinkStep({ linkedSlug: second.slug, loadedSlug: null, linkedLecture: second, hasFetchFailed: false });
    expect(step).toBe('load-linked');
  });

  it('a link to a lecture that does not exist leaves, even with another lecture loaded', () => {
    const step = pickDeepLinkStep({ linkedSlug: 'gone', loadedSlug: first.slug, linkedLecture: null, hasFetchFailed: false });
    expect(step).toBe('leave');
  });

  it('a link whose lecture could not be fetched leaves', () => {
    const step = pickDeepLinkStep({ linkedSlug: second.slug, loadedSlug: null, linkedLecture: undefined, hasFetchFailed: true });
    expect(step).toBe('leave');
  });

  it('a link with no lecture shows the loaded one, or leaves when nothing is loaded', () => {
    const withLoaded = pickDeepLinkStep({ linkedSlug: undefined, loadedSlug: first.slug, linkedLecture: undefined, hasFetchFailed: false });
    const withNothing = pickDeepLinkStep({ linkedSlug: undefined, loadedSlug: null, linkedLecture: undefined, hasFetchFailed: false });
    expect(withLoaded).toBe('show-loaded');
    expect(withNothing).toBe('leave');
  });
});
