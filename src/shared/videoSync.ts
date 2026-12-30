// src/shared/videoSync.ts — Pure decision logic for syncing the operator
// PROGRAM VISUAL monitor to the audience output video. The output window is
// the source of truth; the monitor is a muted mirror that only seeks when
// drift is visible, so it never stutters from constant re-seeking.

export interface MonitorSyncAction {
  /** Seek the monitor element to this time (seconds), if set. */
  seekTo?: number;
  /** Desired play state of the monitor element. */
  playing: boolean;
}

/** Drift (seconds) below which the monitor is left alone. */
export const MONITOR_DRIFT_TOLERANCE_SECONDS = 0.4;

export function decideMonitorSync(
  localTime: number,
  remoteTime: number,
  remotePlaying: boolean,
  duration: number
): MonitorSyncAction {
  const safeRemote = Number.isFinite(remoteTime) && remoteTime > 0 ? remoteTime : 0;
  const safeLocal = Number.isFinite(localTime) && localTime > 0 ? localTime : 0;
  const drift = Math.abs(safeLocal - safeRemote);

  // Ended / held on the last frame: pin the monitor to the same frame.
  const atEnd =
    duration > 0 && Number.isFinite(duration) && safeRemote >= duration - 0.05 && !remotePlaying;

  if (atEnd) {
    return drift > 0.05
      ? { seekTo: Math.min(safeRemote, duration), playing: false }
      : { playing: false };
  }

  if (drift > MONITOR_DRIFT_TOLERANCE_SECONDS) {
    // Covers seek, restart, loop wrap-around and cue changes: the remote
    // position jumped, so jump with it, then match its play state.
    return { seekTo: safeRemote, playing: remotePlaying };
  }

  return { playing: remotePlaying };
}
