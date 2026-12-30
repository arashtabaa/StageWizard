// src/preload/output.ts — Preload script for Output Window (projector/audience display)
import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC,
  ImageFitMode,
  TestPatternType,
  TextConfig,
  TransitionType,
  VideoEndBehavior,
} from '../shared/types';

export interface VideoOptions {
  volume?: number;
  loop?: boolean;
  endBehavior?: VideoEndBehavior;
  transition?: TransitionType;
  transitionDuration?: number;
  startTime?: number;
}

const outputApi = {
  // Listeners for commands sent by Operator
  onShowImage: (
    callback: (
      path: string,
      fitMode: ImageFitMode,
      transition?: TransitionType,
      transitionDuration?: number
    ) => void
  ): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      pathVal: string,
      fitMode: ImageFitMode,
      transition?: TransitionType,
      transitionDuration?: number
    ) => {
      callback(pathVal, fitMode, transition, transitionDuration);
    };
    ipcRenderer.on(IPC.OUTPUT_SHOW_IMAGE, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_SHOW_IMAGE, handler);
  },

  onShowVideo: (callback: (path: string, options?: VideoOptions) => void): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      pathVal: string,
      options?: VideoOptions
    ) => {
      callback(pathVal, options);
    };
    ipcRenderer.on(IPC.OUTPUT_SHOW_VIDEO, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_SHOW_VIDEO, handler);
  },

  onShowText: (
    callback: (
      config: TextConfig,
      transition?: TransitionType,
      transitionDuration?: number
    ) => void
  ): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      config: TextConfig,
      transition?: TransitionType,
      transitionDuration?: number
    ) => {
      callback(config, transition, transitionDuration);
    };
    ipcRenderer.on(IPC.OUTPUT_SHOW_TEXT, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_SHOW_TEXT, handler);
  },

  onShowBlack: (
    callback: (transition?: TransitionType, transitionDuration?: number) => void
  ): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      transition?: TransitionType,
      transitionDuration?: number
    ) => {
      callback(transition, transitionDuration);
    };
    ipcRenderer.on(IPC.OUTPUT_SHOW_BLACK, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_SHOW_BLACK, handler);
  },

  onFreeze: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.OUTPUT_FREEZE, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_FREEZE, handler);
  },

  onUnfreeze: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.OUTPUT_UNFREEZE, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_UNFREEZE, handler);
  },

  onBlackout: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.OUTPUT_BLACKOUT, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_BLACKOUT, handler);
  },

  onRestore: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.OUTPUT_RESTORE, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_RESTORE, handler);
  },

  onShowTestPattern: (callback: (type: TestPatternType) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, type: TestPatternType) => callback(type);
    ipcRenderer.on(IPC.OUTPUT_TEST_PATTERN, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_TEST_PATTERN, handler);
  },

  onShowIdentify: (callback: (displayNumber: number) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, num: number) => callback(num);
    ipcRenderer.on(IPC.OUTPUT_IDENTIFY, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_IDENTIFY, handler);
  },

  onVideoControl: (
    callback: (
      action: 'play' | 'pause' | 'stop' | 'seek' | 'volume',
      value?: number
    ) => void
  ): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      action: 'play' | 'pause' | 'stop' | 'seek' | 'volume',
      value?: number
    ) => {
      callback(action, value);
    };
    ipcRenderer.on(IPC.OUTPUT_VIDEO_CONTROL, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_VIDEO_CONTROL, handler);
  },

  onSetTransition: (callback: (type: TransitionType, duration?: number) => void): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      type: TransitionType,
      duration?: number
    ) => {
      callback(type, duration);
    };
    ipcRenderer.on(IPC.OUTPUT_TRANSITION, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_TRANSITION, handler);
  },

  // Events emitted from Output Window to Operator Window
  sendReady: (): void => {
    ipcRenderer.send(IPC.OUTPUT_READY);
  },

  sendVideoEnded: (): void => {
    ipcRenderer.send(IPC.OUTPUT_VIDEO_ENDED);
  },

  sendVideoTime: (currentTime: number, duration: number, playing: boolean): void => {
    ipcRenderer.send(IPC.OUTPUT_VIDEO_TIME, currentTime, duration, playing);
  },
};

// Expose strictly via contextBridge
contextBridge.exposeInMainWorld('outputApi', outputApi);
contextBridge.exposeInMainWorld('stageCueOutput', outputApi);
