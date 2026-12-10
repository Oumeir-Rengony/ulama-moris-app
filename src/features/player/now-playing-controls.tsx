import { PlayerControls } from '@/components/NowPlaying/player-controls';

import { skipBack15, skipForward15, toggle } from './audio-engine';
import { pickPlayerPlayState } from './player-play-state';
import { selectHasAudioFailed, usePlayerStore } from './player.store';

function handleBackPress() {
  skipBack15();
}

function handleForwardPress() {
  skipForward15();
}

// Now Playing's back 15 / play-pause / forward 15, connected to the player.
// The button shows what the player reports (isPlaying), never what was last pressed: pressing
// asks the engine, and the next status update changes the label. Until the audio has loaded (and
// while it buffers) a spinner shows the tap was heard. When the audio didn't load, every control
// is disabled. The same rules as the mini player's button.
export function NowPlayingControls() {
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isLoaded = usePlayerStore((state) => state.isLoaded);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const hasAudioFailed = usePlayerStore(selectHasAudioFailed);

  const playState = pickPlayerPlayState({ isLoaded, isBuffering, isPlaying, hasAudioFailed });

  return (
    <PlayerControls
      state={playState}
      onBackPress={handleBackPress}
      onTogglePress={toggle}
      onForwardPress={handleForwardPress}
    />
  );
}
