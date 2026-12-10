import { pickPlayerPlayState } from '@/features/player/player-play-state';

describe('pickPlayerPlayState', () => {
  it('shows loading until the audio has loaded', () => {
    expect(pickPlayerPlayState({ isLoaded: false, isBuffering: false, isPlaying: false, hasAudioFailed: false })).toBe('loading');
  });

  it('shows loading while buffering, even if playing', () => {
    expect(pickPlayerPlayState({ isLoaded: true, isBuffering: true, isPlaying: true, hasAudioFailed: false })).toBe('loading');
  });

  it('shows playing while playing', () => {
    expect(pickPlayerPlayState({ isLoaded: true, isBuffering: false, isPlaying: true, hasAudioFailed: false })).toBe('playing');
  });

  it('shows paused otherwise', () => {
    expect(pickPlayerPlayState({ isLoaded: true, isBuffering: false, isPlaying: false, hasAudioFailed: false })).toBe('paused');
  });

  it('shows the disabled play button when the audio did not load, whatever else the status says', () => {
    expect(pickPlayerPlayState({ isLoaded: false, isBuffering: true, isPlaying: false, hasAudioFailed: true })).toBe(
      'failed',
    );
  });
});
