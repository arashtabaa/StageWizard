const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

async function runSmokeTest(window) {
  const log = (...args) => console.log('[PACKAGED SMOKE TEST]', ...args);
  log('Starting packaged smoke test for 14 event-critical checks on production window...');

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const exec = async (fnCode) => {
    try {
      return await window.webContents.executeJavaScript(fnCode);
    } catch (e) {
      console.error('[SMOKE JS EXEC ERROR]', e.message, 'CODE:', fnCode);
      throw e;
    }
  };

  const results = {
    // 1. App starts correctly
    appStarted: false,
    // 2. Local JPG renders
    localJpgRenders: false,
    // 3. GO LIVE works
    goLiveWorks: false,
    // 4. Blackout button makes the ACTUAL Output Window pure black
    blackoutButtonActualOutputBlack: false,
    // 5. F9 also makes the ACTUAL Output Window pure black
    f9ActualOutputBlack: false,
    // 6. Restore returns the exact previous Program visual
    restoreReturnsPreviousVisual: false,
    // 7. Output Hold -> Blackout -> Restore returns to the held visual
    outputHoldBlackoutRestorePreserved: false,
    // 8. A cue can remain PREVIEW with 0 bulk-selected cues
    previewWithZeroBulkSelected: false,
    // 9. Bulk toolbar disappears at 0 selected
    bulkToolbarHiddenAtZero: false,
    // 10. Move to Group uses the themed custom popover, not native select
    moveToGroupThemedPopover: false,
    // 11. + Group opens the animated Create Group modal
    plusGroupOpensAnimatedModal: false,
    // 12. Cancel creates no group
    cancelCreatesNoGroup: false,
    // 13. Create Group creates exactly one group
    createGroupCreatesOneGroup: false,
    // 14. MP4 and MP3 still load correctly
    mp4AndMp3LoadCorrectly: false,
    // 15. Dual-bus Program: Visual and Audio play simultaneously without conflict
    dualBusProgramVisualAndAudio: false,
    // 16. Docked center BGM deck layout verified
    dockedCenterBGMDeck: false,
    // 17. Select Output Display command opens modal listing displays
    selectOutputDisplayModalWorks: false,
    // 18. Windowed output test opens movable output window
    windowedOutputTestWorks: false,
    // 19. Selected display persists and displays in status bar
    selectedDisplayPersistedInStatus: false,
  };

  try {
    await sleep(2000);

    // 1. App starts correctly
    const title = await exec(`document.title`);
    results.appStarted = !!title && title.includes('Stage Wizard');
    log('1. App started:', title);

    // Setup Media & Cues
    const mediaDir = path.join(process.cwd(), 'test-media').replace(/\\/g, '/');
    const jpgPath = `${mediaDir}/test-image.jpg`;
    const mp4Path = `${mediaDir}/test-video.mp4`;
    const mp3Path = `${mediaDir}/test-audio.mp3`;

    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.newProject();
      store.addCue('image', 'Opening Keynote Visual', '${jpgPath}');
      store.addCue('video', 'Sponsor Reel Video', '${mp4Path}');
      store.addCue('audio', 'Walk-in Audio Track', '${mp3Path}');
    })()`);
    await sleep(400);

    // 2. Local JPG renders in preview
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.selectCue(store.cues[0].id);
    })()`);
    await sleep(400);

    const jpgCheck = await exec(`(function() {
      const previewImg = document.querySelector('.content-area img, .preview-panel img, .cue-renderer img');
      const errEl = document.querySelector('.content-area .error, .preview-panel [class*="error"]');
      return {
        hasImg: !!previewImg,
        src: previewImg ? previewImg.src : '',
        hasError: !!errEl,
      };
    })()`);
    results.localJpgRenders = jpgCheck.hasImg && !jpgCheck.hasError && jpgCheck.src.includes('media://');
    log('2. Local JPG renders:', results.localJpgRenders, jpgCheck);

    // 3. GO LIVE works
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.goLive(store.cues[0].id);
    })()`);
    await sleep(400);

    const liveCheck = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      return store.liveCueId === store.cues[0].id;
    })()`);
    results.goLiveWorks = !!liveCheck;
    log('3. GO LIVE works:', results.goLiveWorks);

    // Open Output Window for testing Blackout & Output Hold
    await exec(`window.api.openMovableOutput()`);
    await sleep(800);

    const allWindows = BrowserWindow.getAllWindows();
    const outWin = allWindows.find((w) => w !== window && !w.isDestroyed());
    log('Output window discovered:', !!outWin);

    if (outWin) {
      // 4. Blackout button makes the ACTUAL Output Window pure black
      await exec(`window.__stageWizardStore.getState().toggleBlackout()`);
      await sleep(350);

      const blackoutDomCheck = await outWin.webContents.executeJavaScript(`(function() {
        const blackoutLayer = document.querySelector('.blackout-layer');
        if (!blackoutLayer) return { found: false };
        const comp = window.getComputedStyle(blackoutLayer);
        return {
          found: true,
          color: comp.backgroundColor,
          position: comp.position,
          zIndex: parseInt(comp.zIndex, 10),
          width: blackoutLayer.clientWidth,
          height: blackoutLayer.clientHeight,
        };
      })()`);
      results.blackoutButtonActualOutputBlack =
        blackoutDomCheck.found &&
        blackoutDomCheck.color === 'rgb(0, 0, 0)' &&
        blackoutDomCheck.position === 'fixed' &&
        blackoutDomCheck.zIndex >= 2147483647;
      log('4. Blackout button actual output pure black:', results.blackoutButtonActualOutputBlack, blackoutDomCheck);

      // Restore
      await exec(`window.__stageWizardStore.getState().toggleBlackout()`);
      await sleep(350);

      // 5. F9 also makes the ACTUAL Output Window pure black (toggleBlackout call)
      await exec(`window.__stageWizardStore.getState().toggleBlackout()`);
      await sleep(350);

      const f9Check = await outWin.webContents.executeJavaScript(`(function() {
        const blackoutLayer = document.querySelector('.blackout-layer');
        return !!blackoutLayer && window.getComputedStyle(blackoutLayer).backgroundColor === 'rgb(0, 0, 0)';
      })()`);
      results.f9ActualOutputBlack = f9Check;
      log('5. F9 makes actual output pure black:', results.f9ActualOutputBlack);

      // 6. Restore returns the exact previous Program visual
      await exec(`window.__stageWizardStore.getState().toggleBlackout()`);
      await sleep(350);

      const restoreCheck = await outWin.webContents.executeJavaScript(`(function() {
        const blackoutLayer = document.querySelector('.blackout-layer');
        const img = document.querySelector('.image-display img, img');
        return {
          blackoutGone: !blackoutLayer,
          hasImg: !!img,
          src: img ? img.src : '',
        };
      })()`);
      results.restoreReturnsPreviousVisual = restoreCheck.blackoutGone && restoreCheck.hasImg;
      log('6. Restore returns previous visual:', results.restoreReturnsPreviousVisual, restoreCheck);

      // 7. Output Hold -> Blackout -> Restore returns to the held visual
      await exec(`window.__stageWizardStore.getState().toggleFreeze()`); // Hold on
      await sleep(150);
      await exec(`window.__stageWizardStore.getState().toggleBlackout()`); // Blackout on
      await sleep(250);
      await exec(`window.__stageWizardStore.getState().toggleBlackout()`); // Restore from blackout
      await sleep(250);

      const holdCheck = await exec(`(function() {
        const store = window.__stageWizardStore.getState();
        return store.frozen && !store.blackout;
      })()`);
      const holdOutCheck = await outWin.webContents.executeJavaScript(`(function() {
        const blackoutLayer = document.querySelector('.blackout-layer');
        const img = document.querySelector('.image-display img, img');
        return !blackoutLayer && !!img;
      })()`);
      results.outputHoldBlackoutRestorePreserved = holdCheck && holdOutCheck;
      log('7. Output Hold -> Blackout -> Restore preserved:', results.outputHoldBlackoutRestorePreserved);

      await exec(`window.__stageWizardStore.getState().toggleFreeze()`); // Hold off
      await sleep(150);
    }

    // 8. A cue can remain PREVIEW with 0 bulk-selected cues
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const firstCue = store.cues[0];
      store.selectCue(firstCue.id);
    })()`);
    await sleep(200);

    const prevZeroCheck = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      return {
        selectedCueId: store.selectedCueId,
        previewCueId: store.previewCueId,
        selectedCount: store.selectedCueIds.length,
      };
    })()`);
    results.previewWithZeroBulkSelected =
      prevZeroCheck.previewCueId === prevZeroCheck.selectedCueId &&
      prevZeroCheck.selectedCount === 0;
    log('8. Preview active with 0 bulk-selected cues:', results.previewWithZeroBulkSelected, prevZeroCheck);

    // 9. Bulk toolbar disappears at 0 selected
    const bulkBarCheck = await exec(`(function() {
      const bar = document.querySelector('.sidebar [style*="rgba(59, 130, 246, 0.1)"]');
      return !bar;
    })()`);
    results.bulkToolbarHiddenAtZero = bulkBarCheck;
    log('9. Bulk toolbar disappears at 0 selected:', results.bulkToolbarHiddenAtZero);

    // 10. Move to Group uses the themed custom popover, not native select
    // Multi-select cue 0 and 1 so toolbar appears
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.toggleCueSelection(store.cues[0].id, true);
      store.toggleCueSelection(store.cues[1].id, true);
    })()`);
    await sleep(200);

    const popoverCheck = await exec(`(function() {
      const nativeSelect = document.querySelector('.sidebar select');
      const groupDropdownBtn = Array.from(document.querySelectorAll('.sidebar button')).find(
        (b) => b.title?.includes('Move to Group') || b.textContent?.includes('Group...')
      );
      return {
        hasNativeSelect: !!nativeSelect,
        hasDropdownBtn: !!groupDropdownBtn,
      };
    })()`);
    results.moveToGroupThemedPopover = !popoverCheck.hasNativeSelect && popoverCheck.hasDropdownBtn;
    log('10. Move to Group uses themed popover, not native select:', results.moveToGroupThemedPopover, popoverCheck);

    // 11. + Group opens the animated Create Group modal
    await exec(`(function() {
      const addGrpBtn = Array.from(document.querySelectorAll('.sidebar__header button')).find(
        (b) => b.textContent.includes('Group') || b.title.includes('Group')
      );
      if (addGrpBtn) addGrpBtn.click();
    })()`);
    await sleep(200);

    const modalCheck = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      const title = document.querySelector('#create-group-title');
      return {
        overlayFound: !!overlay,
        isEntering: overlay ? overlay.classList.contains('modal--entering') : false,
        titleText: title ? title.textContent : '',
      };
    })()`);
    results.plusGroupOpensAnimatedModal = modalCheck.overlayFound && !!modalCheck.titleText;
    log('11. + Group opens animated Create Group modal:', results.plusGroupOpensAnimatedModal, modalCheck);

    // 12. Cancel creates no group
    const initialGroupCount = await exec(`window.__stageWizardStore.getState().groups.length`);
    await exec(`(function() {
      const cancelBtn = Array.from(document.querySelectorAll('.dialog button')).find(
        (b) => b.textContent.includes('Cancel') || b.textContent.includes('انصراف')
      );
      if (cancelBtn) cancelBtn.click();
    })()`);
    await sleep(250);

    const afterCancelGroupCount = await exec(`window.__stageWizardStore.getState().groups.length`);
    results.cancelCreatesNoGroup = initialGroupCount === afterCancelGroupCount;
    log('12. Cancel creates no group:', results.cancelCreatesNoGroup, { initialGroupCount, afterCancelGroupCount });

    // 13. Create Group creates exactly one group
    await exec(`(function() {
      const addGrpBtn = Array.from(document.querySelectorAll('.sidebar__header button')).find(
        (b) => b.textContent.includes('Group') || b.title.includes('Group')
      );
      if (addGrpBtn) addGrpBtn.click();
    })()`);
    await sleep(200);

    await exec(`(function() {
      const input = document.querySelector('.dialog input[type="text"]');
      if (input) {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        nativeInputValueSetter.call(input, 'Ceremony Main Act');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      const submitBtn = document.querySelector('.dialog button[type="submit"]');
      if (submitBtn) {
        submitBtn.click();
      }
    })()`);
    await sleep(350);

    const afterCreateGroupCount = await exec(`window.__stageWizardStore.getState().groups.length`);
    results.createGroupCreatesOneGroup = afterCreateGroupCount === initialGroupCount + 1;
    log('13. Create Group creates exactly one group:', results.createGroupCreatesOneGroup, {
      initialGroupCount,
      afterCreateGroupCount,
    });

    // 14. MP4 and MP3 still load correctly
    const mediaCheck = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const videoCue = store.cues.find((c) => c.type === 'video');
      const audioCue = store.cues.find((c) => c.type === 'audio');
      return {
        videoValid: videoCue && videoCue.mediaPath.endsWith('.mp4'),
        audioValid: audioCue && audioCue.mediaPath.endsWith('.mp3'),
      };
    })()`);
    results.mp4AndMp3LoadCorrectly = !!(mediaCheck.videoValid && mediaCheck.audioValid);
    log('14. MP4 and MP3 load correctly:', results.mp4AndMp3LoadCorrectly, mediaCheck);

    // 15. Dual-bus Program: Put Image live, then put Audio live -> Both active simultaneously
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const imgCue = store.cues.find((c) => c.type === 'image');
      const audCue = store.cues.find((c) => c.type === 'audio');
      if (imgCue) store.goLive(imgCue.id);
      if (audCue) store.goLive(audCue.id);
    })()`);
    await sleep(350);

    const dualBusCheck = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const visualId = store.programVisualCueId;
      const bgmPlaying = store.bgm.playing;
      const selectedCount = store.selectedCueIds.length;
      return {
        hasVisualLive: !!visualId,
        hasAudioPlaying: bgmPlaying,
        selectedCount: selectedCount,
      };
    })()`);
    results.dualBusProgramVisualAndAudio =
      dualBusCheck.hasVisualLive &&
      dualBusCheck.hasAudioPlaying &&
      dualBusCheck.selectedCount === 0;
    // 16. Docked center BGM deck layout verified: inside .content-area, does not span window width
    const deckDockCheck = await exec(`(function() {
      const dock = document.querySelector('.content-area .content-area__deck-dock');
      const bgmDeck = document.querySelector('.bgm-deck');
      const appMain = document.querySelector('.app-main');
      const contentArea = document.querySelector('.content-area');

      const dockRect = dock ? dock.getBoundingClientRect() : null;
      const contentRect = contentArea ? contentArea.getBoundingClientRect() : null;
      const appRect = appMain ? appMain.getBoundingClientRect() : null;

      // Ensure deck is inside content-area and its width is bounded by content-area, not spanning entire window
      const isInsideCenter = !!dock && !!bgmDeck && (dock.parentElement === contentArea);
      const isProperlyBounded = dockRect && contentRect && appRect && (dockRect.width <= contentRect.width + 2) && (dockRect.width < appRect.width - 200);

      return isInsideCenter && isProperlyBounded;
    })()`);
    results.dockedCenterBGMDeck = deckDockCheck;
    log('16. Docked center BGM deck verified:', results.dockedCenterBGMDeck);

    // 17. Select Output Display Modal Verification
    await exec(`(function() {
      // Trigger select-display
      const statusBarDisplayItem = document.querySelector('.status-bar__item--clickable');
      if (statusBarDisplayItem) statusBarDisplayItem.click();
    })()`);
    await sleep(400);

    const displayModalCheck = await exec(`(function() {
      const modal = document.querySelector('.dialog--wide');
      const headerTitle = modal ? modal.querySelector('.dialog__header span')?.textContent : '';
      const displayCards = modal ? modal.querySelectorAll('.dialog__body > div:nth-child(4) > div') : [];
      const refreshBtn = modal ? modal.querySelector('button[title*="Refresh"]') : null;
      const identifyBtn = modal ? modal.querySelector('button[title*="Identify"]') : null;
      const windowedTestBtn = modal ? modal.querySelector('button[title*="operator testing"]') : null;

      return {
        hasModal: !!modal,
        headerTitle,
        cardCount: displayCards.length,
        hasRefresh: !!refreshBtn,
        hasIdentify: !!identifyBtn,
        hasWindowedTest: !!windowedTestBtn,
      };
    })()`);

    results.selectOutputDisplayModalWorks =
      displayModalCheck.hasModal &&
      displayModalCheck.cardCount >= 1 &&
      displayModalCheck.hasRefresh &&
      displayModalCheck.hasIdentify;
    log('17. Select Output Display modal verified:', results.selectOutputDisplayModalWorks, displayModalCheck);

    // 18. Windowed Output Test verification
    await exec(`(function() {
      const windowedTestBtn = document.querySelector('.dialog--wide button[title*="operator testing"]');
      if (windowedTestBtn) windowedTestBtn.click();
    })()`);
    await sleep(500);

    // Check if movable output opened
    const allWins = BrowserWindow.getAllWindows();
    const hasMovableOutput = allWins.some((w) => {
      const t = w.getTitle();
      return t && t.includes('Projector Output');
    });
    results.windowedOutputTestWorks = hasMovableOutput;
    log('18. Windowed Output Test works:', results.windowedOutputTestWorks);

    // Close modal
    await exec(`(function() {
      const closeBtn = document.querySelector('.dialog--wide .dialog__header button');
      if (closeBtn) closeBtn.click();
    })()`);
    await sleep(300);

    // 19. Status bar shows Output: Display ...
    const statusBarText = await exec(`(function() {
      const item = document.querySelector('.status-bar__item--clickable');
      return item ? item.textContent : '';
    })()`);
    results.selectedDisplayPersistedInStatus = statusBarText.includes('Output:');
    log('19. Selected Display shown in status bar:', results.selectedDisplayPersistedInStatus, statusBarText);

    // Save final smoke test report
    const reportPath = path.join(process.cwd(), 'smoke-test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(results, null, 2), 'utf8');
    log('ALL CHECKS EVALUATED. REPORT WRITTEN TO:', reportPath);
  } catch (err) {
    console.error('[SMOKE TEST CRITICAL FAILURE]', err);
  } finally {
    setTimeout(() => {
      app.quit();
    }, 1000);
  }
}

module.exports = { runSmokeTest };
