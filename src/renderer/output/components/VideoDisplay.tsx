import React, { useRef, useEffect, forwardRef, useImperativeHandle, useState } from 'react';
import { VideoEndBehavior } from '@shared/types';
import { VideoOptions } from '../env';
import { resolveMediaSource } from '@shared/mediaUrl';

export interface VideoDisplayHandle {
  play: () => Promise<void> | void;
  pause: () => void;
  stop: () => void;
  restart: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unmute: () => void;
  setLoop: (loop: boolean) => void;
  isPlaying: () => boolean;
}

interface VideoDisplayProps {
  path: string;
  options?: VideoOptions;
  onEnded?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
}

export const VideoDisplay = forwardRef<VideoDisplayHandle, VideoDisplayProps>(
  ({ path, options, onEnded, onTimeUpdate }, ref) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [isBlackedOut, setIsBlackedOut] = useState(false);
    const lastReportedTimeRef = useRef<number>(0);

    const volume = options?.volume ?? 1;
    const loop = options?.loop ?? false;
    const endBehavior: VideoEndBehavior = options?.endBehavior ?? 'hold';
    const startTime = options?.startTime ?? 0;

    const formattedUrl = resolveMediaSource(path);

    useImperativeHandle(ref, () => ({
      play: () => {
        setIsBlackedOut(false);
        if (videoRef.current) {
          if (videoRef.current.ended) videoRef.current.currentTime = 0;
          return videoRef.current.play().catch((err) => {
            console.warn('[VideoDisplay] Autoplay/play prevented:', err);
          });
        }
      },
      pause: () => {
        if (videoRef.current) {
          videoRef.current.pause();
        }
      },
      stop: () => {
        if (videoRef.current) {
          videoRef.current.pause();
          videoRef.current.currentTime = 0;
        }
      },
      restart: () => {
        setIsBlackedOut(false);
        if (videoRef.current) {
          videoRef.current.currentTime = 0;
          reportTime(true);
          return videoRef.current.play().catch((err) => {
            console.warn('[VideoDisplay] Restart play prevented:', err);
          });
        }
      },
      seek: (seconds: number) => {
        if (videoRef.current) {
          videoRef.current.currentTime = Math.max(0, seconds);
          reportTime(true);
        }
      },
      setVolume: (val: number) => {
        if (videoRef.current) {
          videoRef.current.volume = Math.max(0, Math.min(1, val));
        }
      },
      mute: () => {
        if (videoRef.current) {
          videoRef.current.muted = true;
        }
      },
      unmute: () => {
        if (videoRef.current) {
          videoRef.current.muted = false;
        }
      },
      setLoop: (isLoop: boolean) => {
        if (videoRef.current) {
          videoRef.current.loop = isLoop;
        }
      },
      isPlaying: () => !!videoRef.current && !videoRef.current.paused && !videoRef.current.ended,
    }));

    const reportTime = (immediate = false) => {
      const video = videoRef.current;
      if (!video) return;

      const now = performance.now();
      // Allow immediate reports or throttled ~200ms
      if (immediate || now - lastReportedTimeRef.current >= 200) {
        lastReportedTimeRef.current = now;
        const currentTime = video.currentTime;
        const duration = isNaN(video.duration) ? 0 : video.duration;

        if (onTimeUpdate) {
          onTimeUpdate(currentTime, duration);
        }
        if (window.outputApi?.sendVideoTime) {
          window.outputApi.sendVideoTime(currentTime, duration, !video.paused && !video.ended);
        }
      }
    };

    useEffect(() => {
      setIsBlackedOut(false);
      const video = videoRef.current;
      if (!video) return;

      video.volume = Math.max(0, Math.min(1, volume));

      if (startTime > 0) {
        video.currentTime = startTime;
      }

      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('[VideoDisplay] Initial play failed:', err);
        });
      }
    }, [path, startTime]);

    useEffect(() => {
      if (videoRef.current) {
        videoRef.current.volume = Math.max(0, Math.min(1, volume));
      }
    }, [volume]);

    const handleEnded = () => {
      if (loop) return;

      if (endBehavior === 'black') {
        setIsBlackedOut(true);
      } else if (endBehavior === 'hold') {
        if (videoRef.current) {
          videoRef.current.pause();
        }
      }

      reportTime(true);
      if (onEnded) {
        onEnded();
      }
      if (window.outputApi?.sendVideoEnded) {
        window.outputApi.sendVideoEnded();
      }
    };

    const handleTimeUpdate = () => {
      reportTime(false);
    };

    if (!path) {
      return <div className="video-display" />;
    }

    return (
      <div className="video-display" style={{ position: 'relative' }}>
        {isBlackedOut && (
          <div style={{ position: 'absolute', inset: 0, backgroundColor: '#000', zIndex: 2 }} />
        )}
        <video
          ref={videoRef}
          src={formattedUrl}
          loop={loop}
          playsInline
          onLoadedMetadata={() => reportTime(true)}
          onSeeked={() => reportTime(true)}
          onPlay={() => reportTime(true)}
          onPause={() => reportTime(true)}
          onEnded={handleEnded}
          onTimeUpdate={handleTimeUpdate}
          onError={(e) => {
            console.error('[VideoDisplay] Video loading error:', e);
          }}
        />
      </div>
    );
  }
);

VideoDisplay.displayName = 'VideoDisplay';

export default VideoDisplay;
