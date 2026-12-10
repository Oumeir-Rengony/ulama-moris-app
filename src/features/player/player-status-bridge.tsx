import { useAudioPlayerStatus, type AudioStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import {
  failCurrentLecture,
  finishPendingResumeIfReady,
  getPlayer,
  isWaitingForResumePoint,
  playNext,
  saveCurrentLectureAsFinished,
  saveCurrentProgress,
} from './audio-engine';
import { rescheduleRemindersIfInBackground } from '@/features/reminders/reschedule-reminders';

import { selectHasAudioFailed, usePlayerStore } from './player.store';

// While playing, the resume point is saved this often.
const CHECKPOINT_INTERVAL_MS = 10_000;

function logResumeError(error: unknown): void {
  console.error('Could not seek to the saved resume point.', error);
}

// True when this update says the lecture's audio didn't load (or broke off).
// One exception, on web: the browser refuses to start playback that no tap started (an
// auto-advance while the tab is in the background, for example). expo-audio reports that as an
// error too, but the audio is loaded and fine: it just stays paused, and play works on the next
// tap. A real load failure on web comes with isLoaded false.
function isAudioFailure(status: AudioStatus): boolean {
  const audioError = status.error ?? null;
  if (audioError === null) {
    return false;
  }
  const isPlayRefusedByBrowser = Platform.OS === 'web' && status.isLoaded;
  if (isPlayRefusedByBrowser) {
    return false;
  }
  return true;
}


// Whether the player is waiting for audio data in order to play: what the players show a spinner for.
//
// expo-audio's isBuffering alone isn't that. On iOS it is also true for a PAUSED lecture whose
// buffer is empty, as after loading a lecture paused and moving it to its resume point (a reminder
// tap, a deep link). A paused player doesn't fill its buffer, so that lasts until play is pressed,
// and the spinner, which can't be pressed, would never go away. timeControlStatus is 'paused'
// whenever the user has paused, on iOS and on Android (where it reads 'playing' while it buffers
// in order to play), so buffering counts only when it isn't 'paused'. Web never reports buffering.
function isBufferingToPlay(status: { isBuffering: boolean; timeControlStatus: string }): boolean {
  if (!status.isBuffering) {
    return false;
  }
  return status.timeControlStatus !== 'paused';
}

// The one place where expo-audio's status reaches the app. Mounted once in the root layout.
// Renders nothing.
//
// Status flows one way: player → this bridge → player.store. Pauses from outside the app (the
// lock screen, a phone call, unplugged headphones) reach the UI only through here, which is why
// buttons never set isPlaying themselves.
export function PlayerStatusBridge() {
  const status = useAudioPlayerStatus(getPlayer());

  const wasPlayingRef = useRef(false);
  const lastCheckpointTimeRef = useRef(0);
  // The same "finished" status can arrive more than once. Advance only once per finish.
  const hasHandledFinishRef = useRef(false);

  useEffect(() => {
    const playerStore = usePlayerStore.getState();

    // While a lecture loads, the player's position and length aren't this lecture's yet (0:00, or
    // the previous lecture's). Keep what the engine set when it started loading: where the lecture
    // will start, and no length (the seek bar then shows the listed duration).
    let positionSec = status.currentTime;
    let durationSec = status.duration;
    if (!status.isLoaded || isWaitingForResumePoint()) {
      positionSec = playerStore.positionSec;
    }
    if (!status.isLoaded) {
      durationSec = 0;
    }

    playerStore.applyStatus({
      isPlaying: status.playing,
      isBuffering: isBufferingToPlay(status),
      isLoaded: status.isLoaded,
      positionSec,
      durationSec,
    });

    // The audio didn't load. expo-audio says so in this one update only, so the store keeps it.
    // Nothing else happens on a failed update: no checkpoint, no auto-advance.
    if (isAudioFailure(status)) {
      failCurrentLecture();
      wasPlayingRef.current = false;
      return;
    }

    // Loaded after all (a late error from an earlier load): back to the normal controls, so the
    // user can never be left with audio playing and no pause button.
    if (selectHasAudioFailed(playerStore) && status.isLoaded) {
      playerStore.clearAudioFailure();
    }

    finishPendingResumeIfReady().catch(logResumeError);

    // Auto-advance. The finished lecture restarts from 0 next time.
    if (status.didJustFinish) {
      wasPlayingRef.current = false;
      if (!hasHandledFinishRef.current) {
        hasHandledFinishRef.current = true;
        saveCurrentLectureAsFinished();
        playNext();
        // A finish from the lock screen may be the last chance to get the reminders right.
        rescheduleRemindersIfInBackground();
      }
      return;
    }
    hasHandledFinishRef.current = false;

    const wasPlaying = wasPlayingRef.current;
    wasPlayingRef.current = status.playing;
    const now = Date.now();

    const didStartPlaying = !wasPlaying && status.playing;
    if (didStartPlaying) {
      lastCheckpointTimeRef.current = now;
      // Start checkpoint: Continue listening switches to this lecture as soon as it plays.
      saveCurrentProgress();
      // Played again after the queue ended (for example from the lock screen): the session is back.
      if (playerStore.hasQueueEnded) {
        playerStore.setHasQueueEnded(false);
      }
      return;
    }

    // A pause from anywhere: the app, the lock screen, a call, headphones.
    const didPause = wasPlaying && !status.playing;
    if (didPause) {
      saveCurrentProgress();
      // A pause from the lock screen may be the last chance to get the reminders right.
      rescheduleRemindersIfInBackground();
      return;
    }

    const isCheckpointDue = status.playing && now - lastCheckpointTimeRef.current >= CHECKPOINT_INTERVAL_MS;
    if (isCheckpointDue) {
      lastCheckpointTimeRef.current = now;
      saveCurrentProgress();
    }
  }, [status]);

  useEffect(() => {
    function handleAppStateChange(nextState: AppStateStatus) {
      if (nextState === 'background') {
        saveCurrentProgress();
        return;
      }
      // Back from the background: show the player's real state on the first frame, before the
      // next status update arrives.
      if (nextState === 'active') {
        const player = getPlayer();
        usePlayerStore.getState().applyStatus({
          isPlaying: player.playing,
          isBuffering: isBufferingToPlay(player.currentStatus),
          isLoaded: player.isLoaded,
          positionSec: player.currentTime,
          durationSec: player.duration,
        });
      }
    }

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  return null;
}
