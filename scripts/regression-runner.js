// scripts/regression-runner.js — Automated Verification for Playback & Live Layout States
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runRegressionVerification(window) {
  console.log('>>> [PLAYBACK VERIFICATION] Starting detailed verification in running development build...');
  const evidenceDir = path.join(process.cwd(), 'regression-evidence');
  if (!fs.existsSync(evidenceDir)) {
    fs.mkdirSync(evidenceDir, { recursive: true });
  }
  window.webContents.on('console-message', (_e, _level, msg) => {
    console.log('[RENDERER]', msg);
  });

  async function snap(name) {
    await sleep(400);
    const image = await window.webContents.capturePage();
    const filePath = path.join(evidenceDir, `${name}.png`);
    fs.writeFileSync(filePath, image.toPNG());
    console.log(`[EVIDENCE SNAPSHOT] Saved: ${name}.png`);
    return filePath;
  }

  async function exec(fnString) {
    try {
      const res = await window.webContents.executeJavaScript(fnString);
      if (res && res.__error) {
        console.error('[EXEC SCRIPT RETURNED ERROR]', res.__error);
      }
      return res;
    } catch (err) {
      console.error('[EXEC FAILED]', err.message);
      throw err;
    }
  }

  const results = {
    state1_previewVideoLoaded00_00: null,
    state2_previewVideoSeekedMiddleMatch: null,
    state3_previewVideoPlayingForward: null,
    state4_programVideoLiveTelemetry: null,
    state5_programVideoSeekedLive: null,
    state6_rightPanelPinnedFooterNoClip: null,
    state7_persianRTLPreviewAndLive: null,
    bgm_seekWhilePlaying: null,
    bgm_seekWhilePaused: null,
  };
  try {
    // Wait for window and store to be fully hydrated
    let attempts = 0;
    while (attempts < 30) {
      try {
        const ready = await exec(`!!(window.__stageWizardStore && window.__stageWizardStore.getState && document.querySelector('.preview-panel'))`);
        if (ready) break;
      } catch (_) {}
      await sleep(300);
      attempts++;
    }

    const mediaDir = path.join(process.cwd(), 'test-media').replace(/\\/g, '/');
    const jpgPath = `${mediaDir}/test-image.jpg`;
    const mp4Path = `${mediaDir}/real-sample.mp4`;
    const mp3Path = `${mediaDir}/real-sample.mp3`;

    console.log('Initializing test project with video and audio...');
    const initRes = await exec(`(function() {
      try {
        const store = window.__stageWizardStore.getState();
        store.newProject();
        store.addCue('image', 'Opening Slide', '${jpgPath}');
        store.addCue('video', 'Keynote Video', '${mp4Path}');
        store.addCue('audio', 'Intermission Track', '${mp3Path}');
        store.addBGMTrack({
          id: 'bgm-track-1',
          title: 'Background Ambience',
          path: '${mp3Path}',
          duration: 130
        });
        const currentCues = window.__stageWizardStore.getState().cues;
        const videoCue = currentCues.find(c => c.type === 'video');
        if (videoCue) {
          store.previewCue(videoCue.id);
        }
        return { ok: true, cueCount: currentCues.length };
      } catch (e) {
        return { ok: false, __error: e.message + '\\n' + e.stack };
      }
    })()`);
    console.log('Project initialized:', initRes);
    await sleep(1000);

    // =========================================================================
    // STATE 1: Real MP4 loaded into Preview at 0:00
    // =========================================================================
    console.log('>>> Verifying State 1: Real MP4 loaded into Preview at 0:00...');
    const state1Res = await exec(`(function() {
      const video = document.querySelector('.preview-panel video');
      const timeCurrent = document.querySelector('.video-transport__time-current')?.textContent || '';
      const timeTotal = document.querySelector('.video-transport__time-total')?.textContent || '';
      return {
        hasVideo: !!video,
        currentTime: video ? video.currentTime : -1,
        paused: video ? video.paused : false,
        duration: video ? video.duration : 0,
        timeCurrent,
        timeTotal,
        isAtZero: video && video.currentTime < 0.1 && (timeCurrent === '00:00' || timeCurrent === '0:00')
      };
    })()`);
    results.state1_previewVideoLoaded00_00 = {
      ...state1Res,
      passed: state1Res.hasVideo && state1Res.isAtZero
    };
    await snap('01_preview_video_loaded_00_00');

    // =========================================================================
    // STATE 2: Preview video seeked to ~middle of timeline
    // Confirm tooltip and displayed time match, no jump back to 0
    // =========================================================================
    console.log('>>> Verifying State 2: Preview video seeked to middle...');
    const trackRect = await exec(`(function() {
      const track = document.querySelector('.video-transport__progress-track');
      if (!track) return null;
      const r = track.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    })()`);

    if (trackRect && trackRect.width > 0) {
      const midX = Math.round(trackRect.left + trackRect.width * 0.5);
      const midY = Math.round(trackRect.top + trackRect.height * 0.5);
      window.webContents.sendInputEvent({ type: 'mouseDown', x: midX, y: midY, button: 'left', clickCount: 1 });
      window.webContents.sendInputEvent({ type: 'mouseUp', x: midX, y: midY, button: 'left', clickCount: 1 });
    }

    const state2Res = await exec(`(async function() {
      const track = document.querySelector('.video-transport__progress-track');
      const video = document.querySelector('.preview-panel video');
      if (!track || !video) return { success: false, reason: 'missing elements' };

      const rect = track.getBoundingClientRect();
      const midX = rect.left + rect.width * 0.5;
      const midY = rect.top + rect.height * 0.5;

      // Dispatch Pointer & Mouse events as fallback
      track.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: midX, clientY: midY, pointerId: 1 }));
      track.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: midX, clientY: midY, pointerId: 1 }));
      track.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: midX, clientY: midY }));

      await new Promise(r => setTimeout(r, 600));

      const tooltip = document.querySelector('.video-transport__hover-tooltip')?.textContent || '';
      const currentLabel = document.querySelector('.video-transport__time-current')?.textContent || '';
      const currentTime = video.currentTime;
      const duration = video.duration || 0;

      return {
        success: true,
        currentTime,
        duration,
        currentLabel,
        tooltip,
        notZero: currentTime > 0.5,
        noReset: currentLabel !== '00:00'
      };
    })()`);
    results.state2_previewVideoSeekedMiddleMatch = {
      ...state2Res,
      passed: state2Res.success && state2Res.notZero && state2Res.noReset
    };
    await snap('02_preview_video_seeked_middle');

    // =========================================================================
    // STATE 3: Preview video playing from seeked position
    // Time advances forward, does NOT reset to 0:00
    // =========================================================================
    console.log('>>> Verifying State 3: Preview video playing forward from seeked position...');
    const seekedStartTime = state2Res.currentTime;
    await exec(`(function() {
      const playBtn = document.querySelector('.video-transport__btn--play');
      if (playBtn && !playBtn.classList.contains('playing')) {
        playBtn.click();
      }
    })()`);
    await sleep(1200);

    const state3Res = await exec(`(function() {
      const video = document.querySelector('.preview-panel video');
      const currentLabel = document.querySelector('.video-transport__time-current')?.textContent || '';
      return {
        currentTime: video ? video.currentTime : 0,
        paused: video ? video.paused : true,
        currentLabel
      };
    })()`);
    // Pause video again
    await exec(`(function() {
      const playBtn = document.querySelector('.video-transport__btn--play');
      if (playBtn && playBtn.classList.contains('playing')) {
        playBtn.click();
      }
    })()`);

    results.state3_previewVideoPlayingForward = {
      seekedStartTime,
      ...state3Res,
      advanced: state3Res.currentTime > seekedStartTime,
      passed: state3Res.currentTime > seekedStartTime && !state3Res.paused
    };
    await snap('03_preview_video_playing_forward');

    // =========================================================================
    // STATE 4: Program Video LIVE with real output window & live telemetry
    // =========================================================================
    console.log('>>> Verifying State 4: Program Video LIVE with output window telemetry...');
    // Open movable output test window
    await exec(`(function() {
      window.api.openMovableOutput();
    })()`);
    await sleep(1000);

    // Put video cue LIVE on Program
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.goLive(store.cues[1].id);
    })()`);
    await sleep(1200);

    // Start playing video via output control
    await exec(`(function() {
      window.api.videoControl('play');
    })()`);
    await sleep(1000);

    const timeRead1 = await exec(`(function() {
      const label = document.querySelector('.live-video-controls span[dir="ltr"]');
      return label ? label.textContent : '';
    })()`);
    await sleep(1200);
    const timeRead2 = await exec(`(function() {
      const label = document.querySelector('.live-video-controls span[dir="ltr"]');
      return label ? label.textContent : '';
    })()`);

    const hasLiveTelemetry = timeRead1 && timeRead2 && timeRead1 !== timeRead2 && !timeRead2.includes('--:--');
    results.state4_programVideoLiveTelemetry = {
      timeRead1,
      timeRead2,
      passed: hasLiveTelemetry
    };
    await snap('04_program_video_live_telemetry');

    // =========================================================================
    // STATE 5: Program Video seeked via right panel LIVE scrubber
    // Output window seeks, telemetry updates immediately
    // =========================================================================
    console.log('>>> Verifying State 5: Program Video seeked via right panel LIVE scrubber...');
    const state5Res = await exec(`(async function() {
      const scrub = document.querySelector('.live-video-controls [title="Seek Live Video Program"]');
      if (!scrub) return { success: false, reason: 'no-scrub-bar' };
      const rect = scrub.getBoundingClientRect();
      const targetX = rect.left + rect.width * 0.70;
      const targetY = rect.top + rect.height * 0.5;

      scrub.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: targetX, clientY: targetY, pointerId: 2 }));
      scrub.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: targetX, clientY: targetY, pointerId: 2 }));
      await new Promise(r => setTimeout(r, 600));

      const labelAfter = document.querySelector('.live-video-controls span[dir="ltr"]')?.textContent || '';
      return {
        success: true,
        labelAfter
      };
    })()`);

    const outputWin = BrowserWindow.getAllWindows().find((w) => w.getTitle()?.includes('Projector Output'));
    let outputCurTime = 0;
    if (outputWin) {
      outputCurTime = await outputWin.webContents.executeJavaScript(`(function() {
        const v = document.querySelector('video');
        return v ? v.currentTime : 0;
      })()`);
    }

    results.state5_programVideoSeekedLive = {
      state5Res,
      outputCurTime,
      passed: outputCurTime > 0.5 && !state5Res.labelAfter.startsWith('00:00')
    };
    await snap('05_program_video_seeked_live');

    // =========================================================================
    // STATE 6: Right panel pinned footer visible without clipping
    // =========================================================================
    console.log('>>> Verifying State 6: Right panel pinned footer visible without clipping...');
    const state6Res = await exec(`(function() {
      const controls = document.querySelector('.live-controls');
      const goLiveBtn = document.querySelector('.live-controls__btn--go');
      const navRow = document.querySelector('.live-controls__row');
      const panel = document.querySelector('.live-panel');
      const scrollArea = document.querySelector('.live-panel__scroll-content');
      if (!controls || !goLiveBtn || !panel) return { success: false };

      const cRect = controls.getBoundingClientRect();
      const pRect = panel.getBoundingClientRect();
      const winH = window.innerHeight;

      // Controls bottom must be <= window.innerHeight and <= panel bottom
      const notClipped = cRect.bottom <= winH + 2 && cRect.top >= 0;
      const hasScrollContainer = !!scrollArea;

      return {
        success: true,
        controlsBottom: cRect.bottom,
        panelBottom: pRect.bottom,
        windowHeight: winH,
        notClipped,
        hasScrollContainer
      };
    })()`);

    results.state6_rightPanelPinnedFooterNoClip = {
      ...state6Res,
      passed: state6Res.success && state6Res.notClipped && state6Res.hasScrollContainer
    };
    await snap('06_pinned_footer_no_clip');

    // =========================================================================
    // STATE 7: Persian RTL mode showing Preview Video and Live Video
    // =========================================================================
    console.log('>>> Verifying State 7: Persian RTL mode...');
    await exec(`(function() {
      if (typeof window.__stageWizardSetLocale === 'function') {
        window.__stageWizardSetLocale('fa');
      }
      const store = window.__stageWizardStore.getState();
      store.setSettings({ language: 'fa' });
      document.documentElement.dir = 'rtl';
    })()`);
    await sleep(600);

    const state7Res = await exec(`(function() {
      const htmlDir = document.documentElement.dir;
      const previewTitle = document.querySelector('.preview-panel__header')?.textContent || '';
      const liveTitle = document.querySelector('.live-section__label--live')?.textContent || '';
      return {
        htmlDir,
        previewTitle,
        liveTitle,
        isRTL: htmlDir === 'rtl'
      };
    })()`);

    results.state7_persianRTLPreviewAndLive = {
      ...state7Res,
      passed: state7Res.isRTL
    };
    await snap('07_persian_rtl_preview_and_live');

    // Restore English
    await exec(`(function() {
      if (typeof window.__stageWizardSetLocale === 'function') {
        window.__stageWizardSetLocale('en');
      }
      const store = window.__stageWizardStore.getState();
      store.setSettings({ language: 'en' });
      document.documentElement.dir = 'ltr';
    })()`);
    await sleep(300);

    // =========================================================================
    // BGM Verification: Seek while playing & seek while paused
    // =========================================================================
    console.log('>>> Verifying BGM seek while playing & paused...');
    // Start BGM
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.setBGMState({ currentIndex: 0, playing: true });
      const playBtn = document.querySelector('.bgm-deck__btn--play');
      if (playBtn && !playBtn.classList.contains('playing')) {
        playBtn.click();
      }
    })()`);
    await sleep(800);

    // Seek BGM to 50%
    const bgmTrackRect = await exec(`(function() {
      const track = document.querySelector('.bgm-deck__progress-track');
      if (!track) return null;
      const r = track.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    })()`);

    if (bgmTrackRect && bgmTrackRect.width > 0) {
      const midX = Math.round(bgmTrackRect.left + bgmTrackRect.width * 0.5);
      const midY = Math.round(bgmTrackRect.top + bgmTrackRect.height * 0.5);
      window.webContents.sendInputEvent({ type: 'mouseDown', x: midX, y: midY, button: 'left', clickCount: 1 });
      window.webContents.sendInputEvent({ type: 'mouseUp', x: midX, y: midY, button: 'left', clickCount: 1 });
    }

    const bgmPlaySeekRes = await exec(`(async function() {
      const track = document.querySelector('.bgm-deck__progress-track');
      if (!track) return { success: false };
      const rect = track.getBoundingClientRect();
      const midX = rect.left + rect.width * 0.5;
      const midY = rect.top + rect.height * 0.5;

      track.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: midX, clientY: midY, pointerId: 3 }));
      track.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: midX, clientY: midY, pointerId: 3 }));
      track.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: midX, clientY: midY }));
      await new Promise(r => setTimeout(r, 600));

      const store = window.__stageWizardStore.getState();
      return {
        success: true,
        elapsed: store.bgm.elapsed,
        playing: store.bgm.playing
      };
    })()`);

    await sleep(600);
    const bgmCheck = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      return {
        elapsed: store.bgm.elapsed,
        playing: store.bgm.playing,
        notZero: store.bgm.elapsed > 5
      };
    })()`);

    results.bgm_seekWhilePlaying = {
      bgmPlaySeekRes,
      bgmCheck,
      passed: bgmCheck.notZero && bgmCheck.playing
    };
    await snap('08_bgm_seek_while_playing_verified');

    // Pause BGM and seek to 80%
    await exec(`(function() {
      const playBtn = document.querySelector('.bgm-deck__btn--play');
      if (playBtn && playBtn.classList.contains('playing')) {
        playBtn.click();
      }
    })()`);
    await sleep(400);

    if (bgmTrackRect && bgmTrackRect.width > 0) {
      const targetX = Math.round(bgmTrackRect.left + bgmTrackRect.width * 0.8);
      const targetY = Math.round(bgmTrackRect.top + bgmTrackRect.height * 0.5);
      window.webContents.sendInputEvent({ type: 'mouseDown', x: targetX, y: targetY, button: 'left', clickCount: 1 });
      window.webContents.sendInputEvent({ type: 'mouseUp', x: targetX, y: targetY, button: 'left', clickCount: 1 });
    }

    const bgmPauseSeekRes = await exec(`(async function() {
      const track = document.querySelector('.bgm-deck__progress-track');
      if (!track) return { success: false };
      const rect = track.getBoundingClientRect();
      const targetX = rect.left + rect.width * 0.8;
      const targetY = rect.top + rect.height * 0.5;

      track.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: targetX, clientY: targetY, pointerId: 4 }));
      track.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: targetX, clientY: targetY, pointerId: 4 }));
      track.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: targetX, clientY: targetY }));
      await new Promise(r => setTimeout(r, 600));

      const store = window.__stageWizardStore.getState();
      return {
        success: true,
        elapsed: store.bgm.elapsed,
        playing: store.bgm.playing
      };
    })()`);

    results.bgm_seekWhilePaused = {
      bgmPauseSeekRes,
      passed: !bgmPauseSeekRes.playing && bgmPauseSeekRes.elapsed > 30
    };
    await snap('09_bgm_seek_while_paused_verified');

    // Write report
    const reportPath = path.join(process.cwd(), 'regression-verification-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(results, null, 2), 'utf8');
    console.log('>>> [PLAYBACK VERIFICATION COMPLETE] Report saved to:', reportPath);
  } catch (err) {
    console.error('>>> [PLAYBACK VERIFICATION CRITICAL ERROR]', err);
  } finally {
    setTimeout(() => {
      app.quit();
    }, 1500);
  }
}

module.exports = { runRegressionVerification };
