export type PlayerPlayState = 'playing' | 'paused' | 'loading' | 'failed';

type PlaybackFlags = {
  isLoaded: boolean;
  isBuffering: boolean;
  isPlaying: boolean;
  hasAudioFailed: boolean;
};

// What the play/pause control of the mini player and of Now Playing shows: disabled when the
// audio didn't load, a spinner while the audio loads or buffers, otherwise pause (playing) or play
// (everything else).
export function pickPlayerPlayState({
  isLoaded,
  isBuffering,
  isPlaying,
  hasAudioFailed,
}: PlaybackFlags): PlayerPlayState {
  if (hasAudioFailed) {
    return 'failed';
  }
  if (!isLoaded) {
    return 'loading';
  }
  if (isBuffering) {
    return 'loading';
  }
  if (isPlaying) {
    return 'playing';
  }
  return 'paused';
}
