import { ImageFitMode, TextConfig, TestPatternType, TransitionType, VideoEndBehavior } from '../shared/types';

export interface VideoOptions {
  volume?: number;
  loop?: boolean;
  endBehavior?: VideoEndBehavior;
  transition?: TransitionType;
  transitionDuration?: number;
  startTime?: number;
}

export interface OutputApi {
  onShowImage: (callback: (path: string, fitMode: ImageFitMode, transition?: TransitionType, transitionDuration?: number) => void) => () => void;
  onShowVideo: (callback: (path: string, options?: VideoOptions) => void) => () => void;
  onShowText: (callback: (config: TextConfig, transition?: TransitionType, transitionDuration?: number) => void) => () => void;
  onShowBlack: (callback: (transition?: TransitionType, transitionDuration?: number) => void) => () => void;
  onFreeze: (callback: () => void) => () => void;
  onUnfreeze: (callback: () => void) => () => void;
  onBlackout: (callback: () => void) => () => void;
  onRestore: (callback: () => void) => () => void;
  onShowTestPattern: (callback: (type: TestPatternType) => void) => () => void;
  onShowIdentify: (callback: (displayNumber: number) => void) => () => void;
  onVideoControl: (callback: (action: 'play' | 'pause' | 'stop' | 'restart' | 'seek' | 'volume' | 'mute' | 'unmute' | 'loop', value?: number) => void) => () => void;
  onSetTransition?: (callback: (type: TransitionType, duration?: number) => void) => () => void;
  sendReady?: () => void;
  sendVideoEnded?: () => void;
  sendVideoTime?: (currentTime: number, duration: number, playing: boolean) => void;
}

declare global {
  interface Window {
    outputApi?: OutputApi;
  }
}
