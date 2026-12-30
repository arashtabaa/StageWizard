import { describe, it, expect } from 'vitest';
import { decideMonitorSync } from './videoSync';

describe('decideMonitorSync (PROGRAM VISUAL monitor)', () => {
  it('plays along without seeking when drift is small', () => {
    expect(decideMonitorSync(10.1, 10.3, true, 60)).toEqual({ playing: true });
  });

  it('seeks and plays when the output jumped (seek / restart / loop wrap)', () => {
    expect(decideMonitorSync(10, 42, true, 60)).toEqual({ seekTo: 42, playing: true });
    expect(decideMonitorSync(59.8, 0.2, true, 60)).toEqual({ seekTo: 0.2, playing: true });
  });

  it('pauses in place when the output is paused (freeze / blackout / operator pause)', () => {
    expect(decideMonitorSync(10.1, 10.2, false, 60)).toEqual({ playing: false });
  });

  it('seeks to the held frame when paused far away', () => {
    expect(decideMonitorSync(0, 25, false, 60)).toEqual({ seekTo: 25, playing: false });
  });

  it('pins to the last frame at end of video', () => {
    expect(decideMonitorSync(12, 60, false, 60)).toEqual({ seekTo: 60, playing: false });
    expect(decideMonitorSync(59.99, 60, false, 60)).toEqual({ playing: false });
  });

  it('tolerates garbage positions', () => {
    expect(decideMonitorSync(NaN, NaN, false, 0)).toEqual({ playing: false });
    expect(decideMonitorSync(-5, -1, true, 0)).toEqual({ playing: true });
  });
});
