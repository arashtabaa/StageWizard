// src/renderer/src/components/Icons.tsx — Professional SVG icons for StageCue
// Consistent 24×24 viewBox, 2px stroke, round caps/joins
import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
  color?: string;
}

const defaultProps: IconProps = { size: 20, color: 'currentColor' };

const icon = (paths: string, fillPaths?: string) =>
  React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className={className}>
      {paths.split('|').map((d, i) => <path key={i} d={d} />)}
      {fillPaths?.split('|').map((d, i) => <path key={`f${i}`} d={d} fill={color} stroke="none" />)}
    </svg>
  ));

// ─── Window Chrome ───────────────────────────────────────────
export const IconMinimize = icon('M4 12h16');
export const IconMaximize = icon('M4 4h16v16H4z');
export const IconRestore = icon('M8 4h12v12H8z|M4 8v12h12');
export const IconClose = icon('M18 6L6 18|M6 6l12 12');

// ─── Toolbar ─────────────────────────────────────────────────
export const IconNewProject = icon('M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z|M14 2v6h6|M12 18v-6|M9 15h6');
export const IconOpen = icon('M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z');
export const IconSave = icon('M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z|M17 21v-8H7v8|M7 3v5h8');
export const IconAddCue = icon('M12 5v14|M5 12h14');
export const IconImportMedia = icon('M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4|M17 8l-5-5-5 5|M12 3v12');
export const IconPrevCue = icon('M15 18l-6-6 6-6');
export const IconNextCue = icon('M9 18l6-6-6-6');
export const IconGoLive = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none" className={className}>
    <path d="M5 3l14 9-14 9V3z" />
  </svg>
));
export const IconPlay = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    stroke={color}
    strokeWidth="1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: 'block', flexShrink: 0 }}
  >
    <polygon points="6 3 20 12 6 21 6 3" />
  </svg>
));
export const IconPause = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    stroke={color}
    strokeWidth="1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: 'block', flexShrink: 0 }}
  >
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </svg>
));
export const IconStop = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    stroke={color}
    strokeWidth="1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: 'block', flexShrink: 0 }}
  >
    <rect x="5" y="5" width="14" height="14" rx="1.5" />
  </svg>
));
export const IconFreeze = icon('M12 2v20|M17 7l-10 10|M17 17L7 7|M2 12h20|M4.93 4.93l14.14 14.14|M19.07 4.93L4.93 19.07');
export const IconBlackout = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="10" />
    <line x1="4" y1="4" x2="20" y2="20" />
  </svg>
));
export const IconTestOutput = icon('M2 3h20v14H2z|M8 21h8|M12 17v4');
export const IconSettings = icon('M12 15a3 3 0 100-6 3 3 0 000 6z|M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z');

// ─── Media Type Icons ────────────────────────────────────────
export const IconImage = icon('M19 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2z|M8.5 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3z|M21 15l-5-5L5 21');
export const IconVideo = icon('M23 7l-7 5 7 5V7z|M14 5H3a2 2 0 00-2 2v10a2 2 0 002 2h11a2 2 0 002-2V7a2 2 0 00-2-2z');
export const IconAudio = icon('M9 18V5l12-2v13|M9 18a3 3 0 11-6 0 3 3 0 016 0z|M21 16a3 3 0 11-6 0 3 3 0 016 0z');
export const IconMusic = icon('M9 18V5l12-2v13|M9 18a3 3 0 11-6 0 3 3 0 016 0z|M21 16a3 3 0 11-6 0 3 3 0 016 0z');
export const IconText = icon('M4 7V4h16v3|M9 20h6|M12 4v16');
export const IconBlackScreen = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none" className={className}>
    <rect x="2" y="3" width="20" height="18" rx="2" />
  </svg>
));

// ─── Status Icons ────────────────────────────────────────────
export const IconCheck = icon('M20 6L9 17l-5-5');
export const IconWarning = icon('M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z|M12 9v4|M12 17h.01');
export const IconError = icon('M12 22a10 10 0 100-20 10 10 0 000 20z|M15 9l-6 6|M9 9l6 6');
export const IconMissing = icon('M12 22a10 10 0 100-20 10 10 0 000 20z|M12 8v4|M12 16h.01');
export const IconRefresh = icon('M23 4v6h-6|M1 20v-6h6|M3.51 9a9 9 0 0114.85-3.36L23 10|M1 14l4.64 4.36A9 9 0 0020.49 15');

// ─── Music Controls ──────────────────────────────────────────
export const IconSkipBack = icon('M19 20L9 12l10-8v16z|M5 19V5');
export const IconSkipForward = icon('M5 4l10 8-10 8V4z|M19 5v14');
export const IconVolume = icon('M11 5L6 9H2v6h4l5 4V5z');
export const IconVolume2 = icon('M11 5L6 9H2v6h4l5 4V5z|M15.54 8.46a5 5 0 010 7.07|M19.07 4.93a10 10 0 010 14.14');
export const IconVolumeX = icon('M11 5L6 9H2v6h4l5 4V5z|M23 9l-6 6|M17 9l6 6');
export const IconRepeat = icon('M17 1l4 4-4 4|M3 11V9a4 4 0 014-4h14|M7 23l-4-4 4-4|M21 13v2a4 4 0 01-4 4H3');
export const IconShuffle = icon('M16 3h5v5|M4 20L21 3|M21 16v5h-5|M15 15l6 6|M4 4l5 5');

// ─── Other ───────────────────────────────────────────────────
export const IconDisplay = icon('M2 3h20v14H2z|M8 21h8|M12 17v4');
export const IconSearch = icon('M11 19a8 8 0 100-16 8 8 0 000 16z|M21 21l-4.35-4.35');
export const IconInfo = icon('M12 22a10 10 0 100-20 10 10 0 000 20z|M12 16v-4|M12 8h.01');
export const IconMenu = icon('M3 12h18|M3 6h18|M3 18h18');
export const IconChevronDown = icon('M6 9l6 6 6-6');
export const IconChevronUp = icon('M18 15l-6-6-6 6');
export const IconTrash = icon('M3 6h18|M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2|M10 11v6|M14 11v6');
export const IconCopy = icon('M20 9h-9a2 2 0 00-2 2v9a2 2 0 002 2h9a2 2 0 002-2v-9a2 2 0 00-2-2z|M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1');
export const IconEdit = icon('M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7|M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z');
export const IconGlobe = icon('M12 22a10 10 0 100-20 10 10 0 000 20z|M2 12h20|M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10A15.3 15.3 0 0112 2z');
export const IconClock = icon('M12 22a10 10 0 100-20 10 10 0 000 20z|M12 6v6l4 2');
export const IconUpload = icon('M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4|M17 8l-5-5-5 5|M12 3v12');
export const IconDownload = icon('M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4|M7 10l5 5 5-5|M12 15V3');
export const IconX = icon('M18 6L6 18|M6 6l12 12');
export const IconGripVertical = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none" className={className}>
    <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
    <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
    <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
  </svg>
));
export const IconEye = icon('M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z|M12 15a3 3 0 100-6 3 3 0 000 6z');
export const IconEyeOff = icon('M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24|M1 1l22 22');
export const IconMaximize2 = icon('M15 3h6v6|M9 21H3v-6|M21 3l-7 7|M3 21l7-7');
export const IconList = icon('M8 6h13|M8 12h13|M8 18h13|M3 6h.01|M3 12h.01|M3 18h.01');
export const IconFolder = icon('M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z');
export const IconFolderOpen = icon('M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z|M2 10h20|M6 10l-2 9h16l2-9H6z');
export const IconCheckSquare = icon('M9 11l3 3L22 4|M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11');
export const IconSquare = icon('M19 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2z');
export const IconMoreVertical = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none" className={className}>
    <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
  </svg>
));
export const IconRestart = icon('M1 4v6h6|M3.51 15a9 9 0 102.13-9.36L1 10');
export const IconVolume1 = icon('M11 5L6 9H2v6h4l5 4V5z|M15.54 8.46a5 5 0 010 7.07');
export const IconListMusic = icon('M21 15V6|M18.5 18a2.5 2.5 0 100-5 2.5 2.5 0 000 5z|M12 12H3|M16 6H3|M12 18H3');
export const IconRepeat1 = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M17 1l4 4-4 4" />
    <path d="M3 11V9a4 4 0 014-4h14" />
    <path d="M7 23l-4-4 4-4" />
    <path d="M21 13v2a4 4 0 01-4 4H3" />
    <path d="M11 10h1v4" />
  </svg>
));
export const IconArrowUp = icon('M12 19V5|M5 12l7-7 7 7');
export const IconArrowDown = icon('M12 5v14|M19 12l-7 7-7-7');
export const IconMoreHorizontal = React.memo(({ size = 20, className, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none" className={className}>
    <circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" />
  </svg>
));


