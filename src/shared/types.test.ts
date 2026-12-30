import { describe, it, expect } from 'vitest';
import {
  APP_NAME,
  APP_SUBTITLE,
  APP_VERSION,
  DEFAULT_SETTINGS,
  Cue,
  ProjectFile,
  IPC,
  sanitizeSettings,
  mergeProjectSettings,
} from './types';
import enLocale from './locales/en.json';
import faLocale from './locales/fa.json';

describe('Shared Constants and Metadata', () => {
  it('has consistent branding constants', () => {
    expect(APP_NAME).toBe('Stage Wizard');
    expect(APP_SUBTITLE).toBe('Live Event & Projector Control');
    expect(APP_VERSION).toBe('1.0.0');
  });

  it('provides safe default settings', () => {
    expect(DEFAULT_SETTINGS.language).toBe('fa');
    expect(DEFAULT_SETTINGS.defaultTransition).toBe('cut');
    expect(DEFAULT_SETTINGS.defaultImageFit).toBe('fit');
    expect(DEFAULT_SETTINGS.defaultVideoEndBehavior).toBe('hold');
    expect(DEFAULT_SETTINGS.fadeDuration).toBe(1000);
    expect(DEFAULT_SETTINGS.duckBGMDuringVideo).toBe(false);
  });

  it('defines essential IPC channels', () => {
    expect(IPC.WINDOW_MINIMIZE).toBeDefined();
    expect(IPC.WINDOW_MAXIMIZE).toBeDefined();
    expect(IPC.WINDOW_CLOSE).toBeDefined();
    expect(IPC.GET_DISPLAYS).toBeDefined();
    expect(IPC.OPEN_OUTPUT).toBeDefined();
    expect(IPC.OUTPUT_SHOW_IMAGE).toBeDefined();
    expect(IPC.OUTPUT_SHOW_VIDEO).toBeDefined();
    expect(IPC.OUTPUT_FREEZE).toBeDefined();
    expect(IPC.OUTPUT_BLACKOUT).toBeDefined();
    expect(IPC.HOTKEY_GO_LIVE).toBeDefined();
  });
});

describe('Bilingual Localization Completeness', () => {
  it('contains English locale entries', () => {
    expect(enLocale.app.name).toContain('Stage Wizard');
    expect(enLocale.toolbar.goLive).toBe('Go Live');
    expect(enLocale.toolbar.freeze).toBe('Output Hold');
    expect(enLocale.toolbar.blackout).toBe('Blackout');
    expect(enLocale.preflight.ready).toBe('READY FOR EVENT');
  });

  it('contains Persian locale entries', () => {
    expect(faLocale.app.name).toContain('استیج ویزارد');
    expect(faLocale.toolbar.goLive).toBe('ارسال به خروجی');
    expect(faLocale.toolbar.freeze).toBe('نگه‌داشت خروجی');
    expect(faLocale.toolbar.blackout).toBe('خاموشی خروجی');
    expect(faLocale.preflight.ready).toBe('آماده اجرا');
  });

  it('matches all top-level sections across English and Persian', () => {
    const enKeys = Object.keys(enLocale).sort();
    const faKeys = Object.keys(faLocale).sort();
    expect(enKeys).toEqual(faKeys);
  });

  it('matches all menu keys across English and Persian', () => {
    const enMenu = Object.keys(enLocale.menu).sort();
    const faMenu = Object.keys(faLocale.menu).sort();
    expect(enMenu).toEqual(faMenu);
  });

  it('matches all toolbar keys across English and Persian', () => {
    const enToolbar = Object.keys(enLocale.toolbar).sort();
    const faToolbar = Object.keys(faLocale.toolbar).sort();
    expect(enToolbar).toEqual(faToolbar);
  });

  it('matches all preflight checklist items across English and Persian', () => {
    const enPreflight = Object.keys(enLocale.preflight).sort();
    const faPreflight = Object.keys(faLocale.preflight).sort();
    expect(enPreflight).toEqual(faPreflight);
  });
});

describe('Live Cue Workflow Data Integrity', () => {
  it('constructs valid Cue objects with image fit and video hold defaults', () => {
    const cue: Cue = {
      id: 'test-1',
      number: 1,
      title: 'Opening Slide',
      type: 'image',
      mediaPath: 'C:\\events\\opening.png',
      notes: 'Display when lights dim',
      status: 'ready',
      duration: 0,
      transition: 'cut',
      transitionDuration: 300,
      loop: false,
      autoAdvance: false,
      imageFit: 'fit',
    };

    expect(cue.type).toBe('image');
    expect(cue.imageFit).toBe('fit');
    expect(cue.transition).toBe('cut');
  });

  it('constructs a serializable ProjectFile document', () => {
    const project: ProjectFile = {
      version: '1.0.0',
      name: 'Annual University Ceremony',
      cues: [],
      bgmTracks: [
        {
          id: 'bgm-1',
          title: 'Opening Ambient Music',
          path: 'C:\\music\\ambient.mp3',
          duration: 180,
        },
      ],
      settings: DEFAULT_SETTINGS,
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    };

    const json = JSON.stringify(project);
    const parsed = JSON.parse(json) as ProjectFile;

    expect(parsed.name).toBe('Annual University Ceremony');
    expect(parsed.bgmTracks.length).toBe(1);
    expect(parsed.settings.language).toBe('fa');
    expect(parsed.settings.theme).toBe('dark');
    expect(parsed.settings.accentColor).toBe('blue');
  });
});

import { resolveMediaSource, formatMediaUrl, formatFileUrl, mapImageFitToCss } from './mediaUrl';

describe('Media URL & Format Normalization', () => {
  it('formats Windows paths to media://app/ protocol for JPG, PNG, WEBP', () => {
    const jpg = resolveMediaSource('C:\\events\\slides\\opening.jpg');
    expect(jpg).toBe('media://app/C:/events/slides/opening.jpg');

    const png = resolveMediaSource('C:\\events\\background 2.png');
    expect(png).toBe('media://app/C:/events/background%202.png');

    const webp = resolveMediaSource('D:\\media\\stage#1.webp');
    expect(webp).toBe('media://app/D:/media/stage%231.webp');
  });

  it('handles Persian characters, parentheses, and special symbols', () => {
    const persian = resolveMediaSource('C:\\Users\\ARASH\\Desktop\\فایل تست (نهایی) #1.jpg');
    expect(persian.startsWith('media://app/C:/Users/ARASH/Desktop/')).toBe(true);
    expect(persian.includes('%231.jpg')).toBe(true);
  });

  it('preserves existing web and protocol URLs', () => {
    expect(resolveMediaSource('https://example.com/live.jpg')).toBe('https://example.com/live.jpg');
    expect(resolveMediaSource('data:image/png;base64,abc')).toBe('data:image/png;base64,abc');
    expect(resolveMediaSource('media://app/C:/test.mp4')).toBe('media://app/C:/test.mp4');
    expect(resolveMediaSource('file:///C:/test.mp4')).toBe('media://app/C:/test.mp4');
  });

  it('maps ImageFitMode to standard CSS object-fit values', () => {
    expect(mapImageFitToCss('fit')).toBe('contain');
    expect(mapImageFitToCss('fill')).toBe('cover');
    expect(mapImageFitToCss('stretch')).toBe('fill');
    expect(mapImageFitToCss('actual')).toBe('none');
    expect(mapImageFitToCss(undefined)).toBe('contain');
  });
});

describe('UI Copy Cleanliness (No AI Artifacts)', () => {
  it('locales contain no decorative double dashes (--)', () => {
    const enStr = JSON.stringify(enLocale);
    const faStr = JSON.stringify(faLocale);
    expect(enStr.includes('--')).toBe(false);
    expect(faStr.includes('--')).toBe(false);
  });

  it('contains proper bilingual strings for media error diagnostics', () => {
    expect(enLocale.common.mediaError).toBe('Unable to load media.');
    expect(enLocale.common.checkFileExists).toBe('Check that the file still exists and is accessible.');
    expect(enLocale.common.fileNotFound).toBe('File not found on disk.');
    expect(enLocale.common.fileNotReadable).toBe('File is empty or unreadable.');
    expect(enLocale.common.mediaDecodeFailed).toBe('Media decoding failed. Check file codec and format.');
    expect(enLocale.common.unsupportedFormat).toBe('Unsupported media format.');
    expect(enLocale.common.urlResolutionFailed).toBe('Failed to resolve media path.');

    expect(faLocale.common.mediaError).toBe('امکان بارگذاری رسانه وجود ندارد.');
    expect(faLocale.common.checkFileExists).toBe('وجود فایل و دسترسی به آن را بررسی کنید.');
    expect(faLocale.common.fileNotFound).toBe('فایل روی حافظه یافت نشد.');
    expect(faLocale.common.fileNotReadable).toBe('فایل خالی است یا قابل خواندن نیست.');
    expect(faLocale.common.mediaDecodeFailed).toBe('خطا در پردازش و رمزگشایی رسانه.');
    expect(faLocale.common.unsupportedFormat).toBe('فرمت رسانه پشتیبانی نمی‌شود.');
    expect(faLocale.common.urlResolutionFailed).toBe('خطا در تبدیل مسیر رسانه.');
  });
});


describe('Settings persistence helpers', () => {
  it('sanitizeSettings drops junk and unknown keys, keeps valid ones', () => {
    expect(sanitizeSettings(null)).toEqual({});
    expect(sanitizeSettings('corrupt')).toEqual({});
    expect(sanitizeSettings([1, 2])).toEqual({});
    expect(
      sanitizeSettings({
        language: 'en',
        theme: 'neon',
        defaultBGMVolume: 7,
        fadeDuration: 'fast',
        autoSave: false,
        unknownKey: true,
      })
    ).toEqual({ language: 'en', autoSave: false });
  });

  it('project show settings apply, but global preferences (language) win', () => {
    const merged = mergeProjectSettings(
      { language: 'en', theme: 'light', autoSave: false },
      { language: 'fa', theme: 'dark', defaultTransition: 'fade', defaultBGMVolume: 0.2 }
    );
    expect(merged.language).toBe('en');
    expect(merged.theme).toBe('light');
    expect(merged.autoSave).toBe(false);
    expect(merged.defaultTransition).toBe('fade');
    expect(merged.defaultBGMVolume).toBe(0.2);
  });

  it('mergeProjectSettings survives a corrupt project settings value', () => {
    const merged = mergeProjectSettings({ language: 'en' }, 'junk');
    expect(merged.language).toBe('en');
    expect(merged.defaultTransition).toBe(DEFAULT_SETTINGS.defaultTransition);
  });
});
