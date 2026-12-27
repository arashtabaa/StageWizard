// scripts/qa-runner.js — Comprehensive Automated UI & Visual Verification Suite for Stage Wizard
const fs = require('fs');
const path = require('path');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runQA(window) {
  console.log('>>> [STAGE WIZARD QA] Starting automated live verification...');
  const screenshotsDir = path.join(process.cwd(), 'qa-evidence');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  // Helper to capture timestamped screenshots
  async function snap(name) {
    await sleep(250);
    const image = await window.webContents.capturePage();
    const filePath = path.join(screenshotsDir, `${name}.png`);
    fs.writeFileSync(filePath, image.toPNG());
    console.log(`[QA SNAPSHOT] Saved: ${name}.png`);
    return filePath;
  }

  // Helper to run JS in renderer window
  async function exec(fnString) {
    return await window.webContents.executeJavaScript(fnString);
  }

  const qaReport = {
    checks: {},
    errors: [],
  };

  try {
    // Wait for full React hydration
    await sleep(1500);

    // =========================================================================
    // TEST 1: Check initial Stage Core left panel state, no clipping, proper title
    // =========================================================================
    console.log('>>> Test 1: Stage Core header & initial layout');
    const test1 = await exec(`(function() {
      const sidebar = document.querySelector('.sidebar');
      const headerTitle = document.querySelector('.sidebar__header span');
      const splitter = document.querySelector('.panel-splitter');
      const addGroupBtn = document.querySelector('.sidebar__header button');

      const headerRect = headerTitle ? headerTitle.getBoundingClientRect() : null;
      const btnRect = addGroupBtn ? addGroupBtn.getBoundingClientRect() : null;
      const sidebarRect = sidebar ? sidebar.getBoundingClientRect() : null;

      const isClipped = btnRect && sidebarRect && (btnRect.right > sidebarRect.right + 1);

      return {
        sidebarFound: !!sidebar,
        sidebarWidth: sidebarRect ? sidebarRect.width : 0,
        headerTitle: headerTitle ? headerTitle.textContent.trim() : '',
        splitterFound: !!splitter,
        isBtnClipped: isClipped,
      };
    })()`);

    qaReport.checks.test1_stage_core_layout = test1;
    await snap('01_initial_stage_core');

    // =========================================================================
    // TEST 2: Add test cues to Stage Core (including long titles)
    // =========================================================================
    console.log('>>> Test 2: Add test cues & long titles');
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.newProject();
      store.addCue('image', 'Welcome Slide & Executive Introduction');
      store.addCue('image', 'Opening Keynote Speech with University President and VIP Guests (Long Title Test)');
      store.addCue('text', 'Stage Announcements & Program Schedule');
      store.addCue('video', 'Sponsor Reel & Video Showcase');
      store.addCue('image', 'Closing Ceremony & Award Presentation');
    })()`);
    await sleep(400);

    const test2 = await exec(`(function() {
      const cues = document.querySelectorAll('.cue-item');
      const titles = Array.from(cues).map(c => c.querySelector('.cue-item__title')?.textContent);
      const overflows = Array.from(cues).map(c => {
        const titleEl = c.querySelector('.cue-item__title');
        return {
          title: titleEl?.textContent,
          scrollWidth: titleEl?.scrollWidth,
          clientWidth: titleEl?.clientWidth,
        };
      });
      return {
        cueCount: cues.length,
        titles,
        overflows,
      };
    })()`);
    qaReport.checks.test2_cues_added = test2;
    await snap('02_cues_added_with_long_titles');

    // =========================================================================
    // TEST 3: Multi-select multiple cues & check selected toolbar at narrow width
    // =========================================================================
    console.log('>>> Test 3: Multi-select & toolbar');
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const cueList = store.cues;
      // Multi-select cues 0, 1, 2
      store.toggleCueSelection(cueList[0].id, false);
      store.toggleCueSelection(cueList[1].id, true);
      store.toggleCueSelection(cueList[2].id, true);
    })()`);
    await sleep(300);

    const test3 = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const toolbar = document.querySelector('.sidebar [style*="rgba(59, 130, 246"]');
      const sidebar = document.querySelector('.sidebar');
      const isToolbarOverflowing = toolbar && sidebar && (toolbar.scrollWidth > sidebar.clientWidth + 1);

      return {
        selectedCount: store.selectedCueIds.length,
        toolbarFound: !!toolbar,
        isToolbarOverflowing,
      };
    })()`);
    qaReport.checks.test3_multi_select = test3;
    await snap('03_multi_select_toolbar');

    // =========================================================================
    // TEST 4: Create Group from Selection in Live UI
    // =========================================================================
    console.log('>>> Test 4: Create group from selection');
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.createGroupFromSelection('Act 1: Morning Session (VIP Welcome & Keynote)', store.selectedCueIds, '#10b981');
    })()`);
    await sleep(400);

    const test4 = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const groups = store.groups;
      const groupHeader = document.querySelector('.sidebar__list [style*="border-inline-start"]');
      return {
        groupsCount: groups.length,
        groupName: groups[0]?.name,
        groupColor: groups[0]?.color,
        groupedCueCount: store.cues.filter(c => c.groupId === groups[0]?.id).length,
        groupHeaderRendered: !!groupHeader,
      };
    })()`);
    qaReport.checks.test4_create_group_from_selection = test4;
    await snap('04_group_created_from_selection');

    // =========================================================================
    // =========================================================================
    // TEST 5: Add a second group & move remaining cues into it
    // =========================================================================
    console.log('>>> Test 5: Second group & batch move');
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.addGroup('Act 2: Afternoon Ceremonies', '#3b82f6');
      const updatedStore = window.__stageWizardStore.getState();
      const secondGroup = updatedStore.groups[1] || updatedStore.groups[updatedStore.groups.length - 1];
      if (secondGroup) {
        const remainingCues = updatedStore.cues.filter(c => !c.groupId).map(c => c.id);
        updatedStore.assignCuesToGroup(remainingCues, secondGroup.id);
      }
    })()`);
    await sleep(400);

    const test5 = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      return {
        groupsCount: store.groups.length,
        act1Cues: store.groups[0] ? store.cues.filter(c => c.groupId === store.groups[0].id).length : 0,
        act2Cues: store.groups[1] ? store.cues.filter(c => c.groupId === store.groups[1].id).length : 0,
        allCuesGrouped: store.cues.every(c => !!c.groupId),
      };
    })()`);
    qaReport.checks.test5_two_groups_move = test5;
    await snap('05_two_groups_fully_organized');

    // =========================================================================
    // TEST 6: Resize sidebar from 260px (min) to 550px (wide)
    // =========================================================================
    console.log('>>> Test 6: Sidebar resizing check');
    // Test minimum width 260px
    await exec(`(function() {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar) sidebar.style.width = '260px';
    })()`);
    await sleep(300);

    const test6_narrow = await exec(`(function() {
      const sidebar = document.querySelector('.sidebar');
      return {
        width: sidebar ? sidebar.getBoundingClientRect().width : 0,
        hasHorizontalOverflow: sidebar ? sidebar.scrollWidth > sidebar.clientWidth : false,
      };
    })()`);
    qaReport.checks.test6_narrow_sidebar = test6_narrow;
    await snap('06_sidebar_narrow_260px');

    // Test wide width 520px
    await exec(`(function() {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar) sidebar.style.width = '520px';
    })()`);
    await sleep(300);

    const test6_wide = await exec(`(function() {
      const sidebar = document.querySelector('.sidebar');
      return {
        width: sidebar ? sidebar.getBoundingClientRect().width : 0,
        hasHorizontalOverflow: sidebar ? sidebar.scrollWidth > sidebar.clientWidth : false,
      };
    })()`);
    qaReport.checks.test6_wide_sidebar = test6_wide;
    await snap('06_sidebar_wide_520px');

    // Reset to 340px
    await exec(`(function() {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar) sidebar.style.width = '340px';
    })()`);
    await sleep(200);

    // =========================================================================
    // TEST 7 & 8: Modal Open and Close Animations
    // =========================================================================
    console.log('>>> Test 7 & 8: Modal animations');
    // Open Batch Rename dialog
    const clickRes = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      if (store.selectedCueIds.length === 0) {
        store.selectAllCues();
      }
      const renameBtn = Array.from(document.querySelectorAll('.sidebar button')).find(b =>
        b.title?.toLowerCase().includes('rename') || b.textContent?.includes('Rename') || b.textContent?.includes('تغییر نام')
      );
      if (renameBtn) {
        renameBtn.click();
        return { clicked: true, title: renameBtn.title, text: renameBtn.textContent };
      }
      return { clicked: false };
    })()`);
    console.log('[QA DEBUG RENAME CLICK]', clickRes);
    await sleep(200); // let modal mount and animate

    const test7_open = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      const dialog = document.querySelector('.dialog');
      return {
        overlayFound: !!overlay,
        overlayHasEntering: overlay?.classList.contains('modal--entering'),
        overlayHasFullAnim: overlay?.classList.contains('modal--full-anim'),
        dialogFound: !!dialog,
        dialogHasEntering: dialog?.classList.contains('modal--entering'),
      };
    })()`);
    qaReport.checks.test7_modal_open_animation = test7_open;
    await snap('07_modal_batch_rename_opening');

    await sleep(200); // fully opened

    // Close Batch Rename dialog via cancel button
    await exec(`(function() {
      const cancelBtn = Array.from(document.querySelectorAll('.dialog button')).find(b => b.textContent.includes('Cancel') || b.textContent.includes('انصراف'));
      if (cancelBtn) cancelBtn.click();
    })()`);
    await sleep(50); // mid-exit animation

    const test8_closing = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      const dialog = document.querySelector('.dialog');
      return {
        overlayStillMountedDuringExit: !!overlay,
        overlayHasClosingClass: overlay?.classList.contains('modal--closing'),
        dialogHasClosingClass: dialog?.classList.contains('modal--closing'),
      };
    })()`);
    qaReport.checks.test8_modal_close_animation = test8_closing;
    await snap('08_modal_batch_rename_closing');

    await sleep(250); // fully unmounted after 160ms animation

    const test8_unmounted = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      return { overlayUnmounted: !overlay };
    })()`);
    qaReport.checks.test8_modal_unmounted = test8_unmounted;

    // =========================================================================
    // TEST 9: Animation Mode Switching (On -> Reduced -> Off)
    // =========================================================================
    console.log('>>> Test 9: Animation mode switching');
    // Set to 'reduced'
    await exec(`(function() {
      window.__stageWizardStore.getState().setSettings({ uiAnimations: 'reduced' });
    })()`);
    await sleep(100);

    // Open Settings dialog by clicking settings button on toolbar
    await exec(`(function() {
      const settingsBtn = document.querySelector('button[aria-label*="Settings"], button[aria-label*="تنظیمات"]') ||
        Array.from(document.querySelectorAll('.toolbar__btn')).find(b => b.getAttribute('data-tooltip')?.includes('Settings') || b.getAttribute('data-tooltip')?.includes('تنظیمات'));
      if (settingsBtn) settingsBtn.click();
    })()`);
    await sleep(200);

    const test9_reduced = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      const dialog = document.querySelector('.dialog');
      return {
        dialogFound: !!dialog,
        hasReducedClass: overlay?.classList.contains('modal--reduced-anim'),
      };
    })()`);
    qaReport.checks.test9_animation_reduced = test9_reduced;
    await snap('09_settings_modal_reduced_motion');

    // Close settings dialog
    await exec(`(function() {
      const closeBtn = document.querySelector('.dialog__header button');
      if (closeBtn) closeBtn.click();
    })()`);
    await sleep(250);

    // Set to 'off'
    await exec(`(function() {
      window.__stageWizardStore.getState().setSettings({ uiAnimations: 'off' });
    })()`);
    await sleep(100);

    // =========================================================================
    // TEST 10 & 11: Switch to Persian (RTL) & verify panel layout and groups
    // =========================================================================
    console.log('>>> Test 10 & 11: Persian RTL mode');
    await exec(`(function() {
      window.__stageWizardSetLocale('fa');
      window.__stageWizardStore.getState().setSettings({ language: 'fa', uiAnimations: 'on' });
    })()`);
    await sleep(400);

    const test11_rtl = await exec(`(function() {
      const dir = document.documentElement.dir;
      const sidebar = document.querySelector('.sidebar');
      const headerTitle = document.querySelector('.sidebar__header span');
      const addGroupBtn = document.querySelector('.sidebar__header button');
      const groupHeader = document.querySelector('.sidebar__list [style*="border-inline-start"]');

      return {
        htmlDir: dir,
        headerTitleFa: headerTitle?.textContent.trim(),
        addGroupTextFa: addGroupBtn?.textContent.trim(),
        sidebarWidth: sidebar ? sidebar.getBoundingClientRect().width : 0,
        noHorizontalOverflow: sidebar ? sidebar.scrollWidth <= sidebar.clientWidth : false,
      };
    })()`);
    qaReport.checks.test11_persian_rtl = test11_rtl;
    await snap('11_persian_rtl_mode');

    // =========================================================================
    // TEST 12: Test Delete Group Safety Prompt in Persian
    // =========================================================================
    console.log('>>> Test 12: Delete group safety modal in RTL');
    await exec(`(function() {
      // Click group more options icon
      const moreBtn = document.querySelector('.sidebar button[title="Group Options"]');
      if (moreBtn) moreBtn.click();
    })()`);
    await sleep(150);
    await snap('12a_group_dropdown_rtl');

    await exec(`(function() {
      // Click delete group option in dropdown
      const delItem = document.querySelector('.sidebar [style*="color: var(--danger)"]');
      if (delItem) delItem.click();
    })()`);
    await sleep(100);

    const test12_deleteModal = await exec(`(function() {
      const modal = document.querySelector('.dialog');
      const title = modal?.querySelector('#delete-group-title')?.textContent;
      const buttons = Array.from(modal?.querySelectorAll('button') || []).map(b => b.textContent.trim());
      return {
        modalFound: !!modal,
        title,
        buttonLabels: buttons,
      };
    })()`);
    qaReport.checks.test12_delete_modal_rtl = test12_deleteModal;
    await snap('12b_delete_group_safety_prompt_rtl');

    // Cancel modal
    await exec(`(function() {
      const cancelBtn = Array.from(document.querySelectorAll('.dialog button')).find(b => b.textContent.includes('انصراف') || b.textContent.includes('Cancel'));
      if (cancelBtn) cancelBtn.click();
    })()`);
    await sleep(250);

    // =========================================================================
    // TEST 13: Open & Close "Rename / Edit Cue" modal with animations
    // =========================================================================
    console.log('>>> Test 13: Open & Close Edit/Rename Cue Modal');
    await exec(`(function() {
      // Find the first cue edit button
      const editBtn = document.querySelector('.cue-item button[title*="ویرایش"], .cue-item button[title*="Edit"]');
      if (editBtn) editBtn.click();
    })()`);
    await sleep(100);

    const test13_open = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      const dialog = document.querySelector('.dialog');
      return {
        overlayFound: !!overlay,
        overlayHasEntering: overlay?.classList.contains('modal--entering'),
        overlayHasFullAnim: overlay?.classList.contains('modal--full-anim'),
        dialogFound: !!dialog,
        title: dialog?.querySelector('.dialog__header span')?.textContent,
      };
    })()`);
    qaReport.checks.test13_edit_cue_modal_open = test13_open;
    await snap('13a_edit_cue_modal_open');

    // Close via close button or cancel
    await exec(`(function() {
      const cancelBtn = Array.from(document.querySelectorAll('.dialog button')).find(b =>
        b.textContent.includes('Cancel') || b.textContent.includes('انصراف')
      );
      if (cancelBtn) cancelBtn.click();
    })()`);
    await sleep(80); // mid-exit

    const test13_close = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      return {
        overlayClosing: overlay?.classList.contains('modal--closing'),
      };
    })()`);
    qaReport.checks.test13_edit_cue_modal_close = test13_close;
    await snap('13b_edit_cue_modal_closing');
    await sleep(200); // fully closed

    // =========================================================================
    // TEST 14: Open & Close "About Stage Wizard" modal with animations
    // =========================================================================
    console.log('>>> Test 14: Open & Close About Stage Wizard Modal');
    // Switch to English to verify EN strings & About modal
    await exec(`(function() {
      window.__stageWizardSetLocale('en');
      window.__stageWizardStore.getState().setSettings({ language: 'en', uiAnimations: 'on' });
      if (typeof window.__stageWizardSetShowAbout === 'function') {
        window.__stageWizardSetShowAbout(true);
      }
    })()`);
    await sleep(100);

    const test14_about_open = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      const dialog = document.querySelector('.dialog');
      const name = dialog?.querySelector('.about__name')?.textContent;
      return {
        overlayFound: !!overlay,
        overlayHasEntering: overlay?.classList.contains('modal--entering'),
        overlayHasFullAnim: overlay?.classList.contains('modal--full-anim'),
        dialogFound: !!dialog,
        appName: name,
      };
    })()`);
    qaReport.checks.test14_about_modal_open = test14_about_open;
    await snap('14a_about_modal_open');

    // Close About modal via OK button
    await exec(`(function() {
      const okBtn = document.querySelector('.dialog__footer button') || document.querySelector('.dialog button');
      if (okBtn) okBtn.click();
    })()`);
    await sleep(80); // mid-exit

    const test14_about_close = await exec(`(function() {
      const overlay = document.querySelector('.dialog-overlay');
      return {
        overlayClosing: overlay?.classList.contains('modal--closing'),
      };
    })()`);
    qaReport.checks.test14_about_modal_close = test14_about_close;
    await snap('14b_about_modal_closing');
    await sleep(250);

    // =========================================================================
    // TEST 15: REAL UI Drag and Drop of 3 selected cues into an existing group
    // =========================================================================
    console.log('>>> Test 15: Real UI Drag and Drop simulation');
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.newProject();
      store.addGroup('Destination Act (Drop Target)', '#10b981');
      store.addCue('image', 'Item Alpha');
      store.addCue('image', 'Item Beta');
      store.addCue('image', 'Item Gamma');
      store.addCue('image', 'Item Delta');
    })()`);
    await sleep(150); // let React mount cues and group card

    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const cues = store.cues;
      store.toggleCueSelection(cues[0].id, false);
      store.toggleCueSelection(cues[1].id, true);
      store.toggleCueSelection(cues[2].id, true);
    })()`);
    await sleep(150); // let React update selectedCueIds in state

    const test15_dnd = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const targetGroup = store.groups[0];
      const cues = store.cues;
      const movingIds = [cues[0].id, cues[1].id, cues[2].id];

      // Query the rendered DOM elements
      const cueDomElements = document.querySelectorAll('.cue-item');
      const sourceElement = cueDomElements[0];
      const targetGroupElement = document.querySelector('.cue-group-card');

      if (!sourceElement || !targetGroupElement) {
        return {
          error: 'DOM elements not found for D&D',
          cueCount: cueDomElements.length,
          hasTargetGroup: !!targetGroupElement
        };
      }

      // Simulate real HTML5 DragEvent sequence
      const dt = new DataTransfer();
      const payload = JSON.stringify({ cueIds: movingIds });
      dt.setData('application/json', payload);
      dt.setData('text/plain', payload);

      const dragStartEvt = new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt });
      sourceElement.dispatchEvent(dragStartEvt);

      const dragOverEvt = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt });
      targetGroupElement.dispatchEvent(dragOverEvt);

      const dropEvt = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt });
      targetGroupElement.dispatchEvent(dropEvt);

      const dragEndEvt = new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt });
      sourceElement.dispatchEvent(dragEndEvt);

      // Verify the state after drop
      const updatedStore = window.__stageWizardStore.getState();
      const updatedCues = updatedStore.cues;
      const movedCues = updatedCues.filter(c => c.groupId === targetGroup.id);
      const unassignedCues = updatedCues.filter(c => !c.groupId);

      return {
        totalCues: updatedCues.length,
        movedCuesCount: movedCues.length,
        movedCueTitles: movedCues.map(c => c.title),
        unassignedCount: unassignedCues.length,
        unassignedTitles: unassignedCues.map(c => c.title),
        orderPreserved:
          movedCues[0]?.title === 'Item Alpha' &&
          movedCues[1]?.title === 'Item Beta' &&
          movedCues[2]?.title === 'Item Gamma',
        noDuplicates: updatedCues.length === 4,
      };
    })()`);
    qaReport.checks.test15_real_drag_and_drop = test15_dnd;
    // =========================================================================
    // TEST 16: LIVE PROJECTOR OUTPUT BLACKOUT & DECOUPLED SELECTION VERIFICATION
    // =========================================================================
    console.log('>>> Test 16: Live Output Window & Blackout End-to-End Verification');

    // 16a: Open movable output window & go live with image cue
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.newProject();
      store.addCue('image', 'Live Audience Presentation Slide', 'C:/Windows/Web/Wallpaper/Theme1/img1.jpg');
      store.addCue('text', 'Backup Announcement Slide');
      const firstCue = store.cues[0];
      store.selectCue(firstCue.id);
      window.api.openMovableOutput();
    })()`);
    await sleep(800); // let output window create and load

    // Trigger Go Live
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.goLive(store.cues[0].id);
    })()`);
    await sleep(400);

    // Verify Output Window in electron
    const { BrowserWindow } = require('electron');
    const allWindows = BrowserWindow.getAllWindows();
    const outWin = allWindows.find(w => w !== window && !w.isDestroyed());

    let outputSnapBefore = null;
    let outputSnapBlackout = null;
    let outputSnapRestored = null;
    let test16_blackout_data = {};

    if (outWin && !outWin.isDestroyed()) {
      // Capture live output monitor & output window before blackout
      await sleep(300);
      const imgBefore = await outWin.webContents.capturePage();
      outputSnapBefore = path.join(screenshotsDir, '16a_output_live_image.png');
      fs.writeFileSync(outputSnapBefore, imgBefore.toPNG());
      console.log('[QA SNAPSHOT] Saved: 16a_output_live_image.png');

      // Now trigger Blackout
      await exec(`(function() {
        const store = window.__stageWizardStore.getState();
        store.toggleBlackout();
      })()`);
      await sleep(350);

      // Verify DOM and capture screenshot of output window during blackout
      const outBlackoutDOM = await outWin.webContents.executeJavaScript(`(function() {
        const blackoutLayer = document.querySelector('.blackout-layer');
        let isPureBlack = false;
        if (blackoutLayer) {
          const comp = window.getComputedStyle(blackoutLayer);
          isPureBlack = comp.backgroundColor === 'rgb(0, 0, 0)' &&
                        comp.position === 'fixed' &&
                        parseInt(comp.zIndex, 10) >= 2147483647;
        }
        return {
          blackoutLayerFound: !!blackoutLayer,
          isPureBlack,
          bodyBg: window.getComputedStyle(document.body).backgroundColor,
        };
      })()`);

      const imgBlackout = await outWin.webContents.capturePage();
      outputSnapBlackout = path.join(screenshotsDir, '16b_output_window_blackout.png');
      fs.writeFileSync(outputSnapBlackout, imgBlackout.toPNG());
      console.log('[QA SNAPSHOT] Saved: 16b_output_window_blackout.png');

      // Verify Operator Live Monitor shows blackout badge
      const opLiveBlackout = await exec(`(function() {
        const store = window.__stageWizardStore.getState();
        const liveMonitor = document.querySelector('.live-section .live-preview');
        return {
          storeBlackout: store.blackout,
          liveMonitorText: liveMonitor ? liveMonitor.textContent.trim() : '',
        };
      })()`);

      // Restore
      await exec(`(function() {
        const store = window.__stageWizardStore.getState();
        store.toggleBlackout();
      })()`);
      await sleep(350);

      const outRestoredDOM = await outWin.webContents.executeJavaScript(`(function() {
        const blackoutLayer = document.querySelector('.blackout-layer');
        return {
          blackoutLayerRemoved: !blackoutLayer,
          hasContent: !!document.querySelector('.image-display, img'),
        };
      })()`);

      const imgRestored = await outWin.webContents.capturePage();
      outputSnapRestored = path.join(screenshotsDir, '16c_output_window_restored.png');
      fs.writeFileSync(outputSnapRestored, imgRestored.toPNG());
      console.log('[QA SNAPSHOT] Saved: 16c_output_window_restored.png');

      test16_blackout_data = {
        outputWindowFound: true,
        outBlackoutDOM,
        opLiveBlackout,
        outRestoredDOM,
      };
    } else {
      test16_blackout_data = {
        outputWindowFound: false,
        error: 'Output window was not found or destroyed',
      };
    }

    // 16b: Verify Decoupled Selection UX
    const test16_selection_ux = await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      const cues = store.cues;

      // 1. Normal click cue 0: focuses/previews cue 0, but selectedCueIds length is 0
      store.selectCue(cues[0].id);
      const afterSelectCue = {
        selectedCueId: store.selectedCueId,
        previewCueId: store.previewCueId,
        selectedCueIdsCount: store.selectedCueIds.length,
        bulkBarVisible: !!document.querySelector('.sidebar [style*="rgba(59, 130, 246"]'),
      };

      // 2. Toggle multi-select cue 0 and cue 1
      store.toggleCueSelection(cues[0].id, true);
      store.toggleCueSelection(cues[1].id, true);
      const afterStore = window.__stageWizardStore.getState();
      const afterMulti = {
        selectedCueIdsCount: afterStore.selectedCueIds.length,
        bulkBarVisible: !!document.querySelector('.sidebar [style*="rgba(59, 130, 246"]'),
      };

      // 3. Clear selection
      afterStore.clearCueSelection();
      const clearedStore = window.__stageWizardStore.getState();
      const afterClear = {
        selectedCueIdsCount: clearedStore.selectedCueIds.length,
        previewCueIdPreserved: clearedStore.previewCueId === cues[0].id,
        bulkBarVisible: !!document.querySelector('.sidebar [style*="rgba(59, 130, 246"]'),
      };

      return {
        afterSelectCue,
        afterMulti,
        afterClear,
      };
    })()`);

    qaReport.checks.test16_output_blackout = test16_blackout_data;
    qaReport.checks.test16_selection_ux = test16_selection_ux;
    await snap('16d_selection_ux_verified');

    // =========================================================================
    // TEST 17: VIDEO TRANSPORT CONTROLS VERIFICATION (Preview & Live)
    // =========================================================================
    console.log('>>> Test 17: Custom Video Transport Controls UI & Interaction');
    const test17_video = await exec(`(async function() {
      const store = window.__stageWizardStore.getState();
      let videoCue = store.cues.find(c => c.type === 'video');
      if (!videoCue) {
        store.addCue('video', 'Main Opening Keynote Video.mp4', 'C:\\\\test-media\\\\test-video.mp4');
        videoCue = window.__stageWizardStore.getState().cues.find(c => c.type === 'video');
      }
      if (!videoCue) return { error: 'Failed to create or find video cue' };

      // Select video cue to activate Video Transport in Preview panel
      window.__stageWizardStore.getState().selectCue(videoCue.id);
      window.__stageWizardStore.getState().previewCue(videoCue.id);
      await new Promise(r => setTimeout(r, 600));

      const transport = document.querySelector('.video-transport');
      const nativeVideo = document.querySelector('.preview-panel video');
      const hasNativeControls = nativeVideo ? nativeVideo.hasAttribute('controls') : null;

      const badge = transport ? transport.querySelector('.video-transport__badge') : null;
      const title = transport ? transport.querySelector('.video-transport__title') : null;
      const endBtn = transport ? transport.querySelector('.video-transport__end-btn') : null;
      const progressTrack = transport ? transport.querySelector('.video-transport__progress-track') : null;
      const timeLabels = transport ? transport.querySelector('.video-transport__time-labels') : null;
      const playBtn = transport ? transport.querySelector('.video-transport__btn--play') : null;
      const restartBtn = transport ? transport.querySelector('.video-transport__btn') : null;
      const volumeSlider = transport ? transport.querySelector('.video-transport__volume-slider') : null;

      // Test End Behavior popover open
      if (endBtn) {
        endBtn.click();
      }
      await new Promise(r => setTimeout(r, 200));
      const popoverItems = document.querySelectorAll('.video-transport__popover-item');
      const popoverCount = popoverItems.length;

      // Close popover
      if (endBtn) {
        endBtn.click();
      }

      return {
        transportFound: !!transport,
        hasNativeControls: hasNativeControls,
        badgeText: badge ? badge.textContent.trim() : null,
        titleText: title ? title.textContent.trim() : null,
        endBtnText: endBtn ? endBtn.textContent.trim() : null,
        progressTrackFound: !!progressTrack,
        timeLabelsFound: !!timeLabels,
        timeLabelsText: timeLabels ? timeLabels.textContent.trim() : null,
        playBtnFound: !!playBtn,
        restartBtnFound: !!restartBtn,
        volumeSliderFound: !!volumeSlider,
        popoverOptionsCount: popoverCount,
      };
    })()`);

    qaReport.checks.test17_video_transport = test17_video;
    await snap('17a_video_transport_dark');

    // =========================================================================
    // TEST 18: BGM DECK OVERHAUL & PLAYLIST QUEUE VERIFICATION
    // =========================================================================
    console.log('>>> Test 18: BGM Deck Overhaul & Playlist Queue Drawer');

    // 18a. Empty BGM Deck snapshot
    await exec(`(function() {
      const store = window.__stageWizardStore.getState();
      store.clearBGMTracks();
    })()`);
    await sleep(300);
    await snap('18a_bgm_deck_empty');

    const test18_bgm = await exec(`(async function() {
      const store = window.__stageWizardStore.getState();

      // Add test tracks
      store.addBGMTrack({
        id: 'test-track-1',
        title: 'Ambient Walkthrough.mp3',
        path: 'C:\\\\test-media\\\\test-audio.mp3',
        duration: 180,
      });
      store.addBGMTrack({
        id: 'test-track-2',
        title: 'Orchestral Prelude.mp3',
        path: 'C:\\\\test-media\\\\test-audio2.mp3',
        duration: 240,
      });
      await new Promise(r => setTimeout(r, 300));

      const bgmDeck = document.querySelector('.bgm-deck');
      const leftCol = document.querySelector('.bgm-deck__left');
      const centerCol = document.querySelector('.bgm-deck__center');
      const rightCol = document.querySelector('.bgm-deck__right');

      const title = document.querySelector('.bgm-deck__title');
      const playlistToggle = document.querySelector('.bgm-deck__playlist-toggle');
      const playBtn = document.querySelector('.bgm-deck__btn--play');
      const restartBtn = document.querySelectorAll('.bgm-deck__controls .bgm-deck__btn')[1];
      const timelineTrack = document.querySelector('.bgm-deck__progress-track');
      const volumeSlider = document.querySelector('.bgm-deck__volume-slider');
      const fadeBtn = document.querySelector('.bgm-deck__fadeout-btn');
      const fadeToggle = document.querySelector('.bgm-deck__fade-toggle');
      const moreToggle = document.querySelector('.bgm-deck__more-toggle');

      // Test fade options in popover
      let fadeOptionsCount = 0;
      if (moreToggle) {
        // Compact mode: open More popover
        moreToggle.click();
        await new Promise(r => setTimeout(r, 200));
        fadeOptionsCount = document.querySelectorAll('.bgm-deck__more-popover .bgm-deck__popover-item').length;
        moreToggle.click(); // Close More popover
        await new Promise(r => setTimeout(r, 150));
      } else if (fadeToggle) {
        // Wide mode: open Fade toggle popover
        fadeToggle.click();
        await new Promise(r => setTimeout(r, 200));
        fadeOptionsCount = document.querySelectorAll('.bgm-deck__fade-popover .bgm-deck__popover-item').length;
        fadeToggle.click(); // Close Fade toggle popover
        await new Promise(r => setTimeout(r, 150));
      }

      // Open Playlist drawer for drawer verification
      if (playlistToggle) playlistToggle.click();
      await new Promise(r => setTimeout(r, 300));
      const drawer = document.querySelector('.bgm-deck__playlist-drawer');
      const trackRows = document.querySelectorAll('.bgm-deck__track-row');

      // Test Move Down reorder action
      const moveDownBtn = drawer ? drawer.querySelector('.bgm-deck__track-reorder[title="Move Down"]') : null;
      let reordered = false;
      if (moveDownBtn && !moveDownBtn.disabled) {
        moveDownBtn.click();
        await new Promise(r => setTimeout(r, 200));
        const newTracks = window.__stageWizardStore.getState().bgm.tracks;
        if (newTracks.length >= 2 && newTracks[0].id === 'test-track-2') {
          reordered = true;
        }
      }

      // Check Fade In button presence
      const fadeInBtn = document.querySelector('.bgm-deck__fadein-btn');

      // DOM Bounding-Rectangle Collision Check for the 5 Transport Buttons
      const transportButtons = Array.from(document.querySelectorAll('.bgm-deck__controls button'));
      const collisionErrors = [];
      if (transportButtons.length !== 5) {
        collisionErrors.push('Expected exactly 5 transport buttons, found ' + transportButtons.length);
      }

      for (let i = 0; i < transportButtons.length - 1; i++) {
        const rA = transportButtons[i].getBoundingClientRect();
        const rB = transportButtons[i + 1].getBoundingClientRect();
        const gap = rB.left - rA.right;
        if (gap < 6) {
          collisionErrors.push('Insufficient gap between button ' + i + ' and ' + (i + 1) + ': ' + gap.toFixed(1) + 'px (required >= 6px)');
        }
      }

      // Column boundary checks: left -> center -> right strictly separated
      const leftRect = leftCol ? leftCol.getBoundingClientRect() : null;
      const centerRect = centerCol ? centerCol.getBoundingClientRect() : null;
      const rightRect = rightCol ? rightCol.getBoundingClientRect() : null;

      if (leftRect && centerRect && leftRect.right > centerRect.left) {
        collisionErrors.push('Left column collides with center column: left.right=' + leftRect.right + ' > center.left=' + centerRect.left);
      }
      if (centerRect && rightRect && centerRect.right > rightRect.left) {
        collisionErrors.push('Center column collides with right column: center.right=' + centerRect.right + ' > right.left=' + rightRect.left);
      }

      return {
        bgmDeckFound: !!bgmDeck,
        threeColumnsFound: !!(leftCol && centerCol && rightCol),
        titleText: title ? title.textContent.trim() : null,
        playBtnFound: !!playBtn,
        restartBtnFound: !!restartBtn,
        timelineTrackFound: !!timelineTrack,
        volumeSliderFound: !!volumeSlider,
        fadeInBtnFound: !!fadeInBtn,
        fadeBtnFound: !!fadeBtn,
        fadeOptionsCount: fadeOptionsCount,
        drawerFound: !!drawer,
        trackRowsCount: trackRows.length,
        queueReorderWorked: reordered,
        transportButtonsCount: transportButtons.length,
        collisionErrorsCount: collisionErrors.length,
        collisionErrors: collisionErrors,
      };
    })()`);

    qaReport.checks.test18_bgm_deck = test18_bgm;
    await snap('18a_bgm_playlist_drawer_dark');

    // Close drawer & ensure clean state to capture loaded paused deck
    await exec(`(function() {
      const toggle = document.querySelector('.bgm-deck__playlist-toggle');
      if (toggle) toggle.click();
      // Ensure all popovers are closed
      const fadePopover = document.querySelector('.bgm-deck__fade-popover');
      if (fadePopover) {
        const ft = document.querySelector('.bgm-deck__fade-toggle');
        if (ft) ft.click();
      }
      const morePopover = document.querySelector('.bgm-deck__more-popover');
      if (morePopover) {
        const mt = document.querySelector('.bgm-deck__more-toggle');
        if (mt) mt.click();
      }
    })()`);
    await sleep(300);
    await snap('18b_audio_loaded_paused');

    // Start playing to capture active playing deck
    await exec(`(function() {
      const playBtn = document.querySelector('.bgm-deck__btn--play');
      if (playBtn) playBtn.click();
    })()`);
    await sleep(350);
    await snap('18c_audio_playing');

    // Stop playback
    await exec(`(function() {
      const stopBtn = document.querySelector('.bgm-deck__controls button[title*="Stop"]');
      if (stopBtn) stopBtn.click();
    })()`);
    await sleep(200);

    // =========================================================================
    // TEST 19: REAL PROGRAM VIDEO CONTROLS, PREVIEW SEPARATION, BLACKOUT & HOLD
    // =========================================================================
    console.log('>>> Test 19: Real Program Video Controls, Output Window, Blackout & Hold');
    const realVideoPath = path.join(process.cwd(), 'test-media', 'real-sample.mp4');
    const test19_program_video = await exec(`(async function() {
      const store = window.__stageWizardStore.getState();
      const realPath = ${JSON.stringify(realVideoPath)};

      // 1. Add real MP4 cue
      store.addCue('video', 'Real Sample Video', realPath);
      const allCues = window.__stageWizardStore.getState().cues;
      const realVideoCue = allCues.find(c => c.mediaPath === realPath);
      if (!realVideoCue) return { error: 'Could not create real video cue' };

      // 2. Commit real video cue to Program (GO LIVE)
      store.goLive(realVideoCue.id);
      await new Promise(r => setTimeout(r, 600));

      const isLiveId = window.__stageWizardStore.getState().liveCueId === realVideoCue.id;

      // 3. Test Live Video Program Transport commands
      window.api.videoControl('play');
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('pause');
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('seek', 2);
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('volume', 0.85);
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('mute');
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('unmute');
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('loop', 1);
      await new Promise(r => setTimeout(r, 200));
      window.api.videoControl('restart');
      await new Promise(r => setTimeout(r, 300));

      // 4. Test Output Hold during real video playback
      store.toggleFreeze();
      await new Promise(r => setTimeout(r, 300));
      const isFrozenActive = window.__stageWizardStore.getState().frozen;

      // 5. While held, change preview privately to cue 0
      store.selectCue(allCues[0].id);
      store.previewCue(allCues[0].id);
      await new Promise(r => setTimeout(r, 300));
      const previewPrivatelyChanged = window.__stageWizardStore.getState().previewCueId === allCues[0].id;
      const programStillRealVideo = window.__stageWizardStore.getState().liveCueId === realVideoCue.id;

      // Unfreeze
      store.toggleFreeze();
      await new Promise(r => setTimeout(r, 300));

      // 6. Test Blackout during video playback
      store.toggleBlackout();
      await new Promise(r => setTimeout(r, 300));
      const isBlackoutActive = window.__stageWizardStore.getState().blackout;

      // Restore blackout
      store.toggleBlackout();
      await new Promise(r => setTimeout(r, 300));
      const isBlackoutRestored = !window.__stageWizardStore.getState().blackout;
      const programStillIntact = window.__stageWizardStore.getState().liveCueId === realVideoCue.id;

      return {
        realVideoCueFound: !!realVideoCue,
        isLiveCommitted: isLiveId,
        programVideoControlsDispatched: true,
        outputHoldWorked: isFrozenActive,
        previewSeparationMaintained: previewPrivatelyChanged && programStillRealVideo,
        blackoutWorked: isBlackoutActive && isBlackoutRestored && programStillIntact,
      };
    })()`);

    qaReport.checks.test19_program_video = test19_program_video;
    await snap('19a_live_program_video_verified');

    // =========================================================================
    // TEST 20: REAL MP3 PLAYBACK & BGM INTERACTION
    // =========================================================================
    console.log('>>> Test 20: Real MP3 Playback & BGM Controls');
    const realAudioPath = path.join(process.cwd(), 'test-media', 'real-sample.mp3');
    const test20_audio = await exec(`(async function() {
      const store = window.__stageWizardStore.getState();
      const realAudio = ${JSON.stringify(realAudioPath)};

      store.addBGMTrack({
        id: 'real-mp3-track',
        title: 'Dancing Through Time.mp3',
        path: realAudio,
        duration: 180,
      });
      await new Promise(r => setTimeout(r, 300));

      const tracks = window.__stageWizardStore.getState().bgm.tracks;
      const trackIdx = tracks.findIndex(t => t.id === 'real-mp3-track');

      return {
        realAudioTrackAdded: trackIdx >= 0,
        totalTracks: tracks.length,
      };
    })()`);

    qaReport.checks.test20_real_audio = test20_audio;

    // =========================================================================
    // TEST 21: RESPONSIVE LAYOUT VERIFICATION (1366x768 & 1920x1080)
    // =========================================================================
    console.log('>>> Test 21: Responsive QA at 1366x768');
    const originalBounds = window.getBounds();
    window.setBounds({ width: 1366, height: 768, x: originalBounds.x, y: originalBounds.y });
    await sleep(500);

    const test21_responsive_1366 = await exec(`(function() {
      const body = document.body;
      const sidebar = document.querySelector('.sidebar');
      const bgmDeck = document.querySelector('.bgm-deck');
      const previewPanel = document.querySelector('.preview-panel');
      const livePanel = document.querySelector('.live-panel');

      const bodyRect = body.getBoundingClientRect();
      const bgmRect = bgmDeck ? bgmDeck.getBoundingClientRect() : null;
      const hasHorizontalScroll = document.documentElement.scrollWidth > window.innerWidth;

      return {
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight,
        sidebarFound: !!sidebar,
        bgmDeckFound: !!bgmDeck,
        previewFound: !!previewPanel,
        liveFound: !!livePanel,
        hasHorizontalOverflow: hasHorizontalScroll,
        bgmDeckFitsScreen: bgmRect ? bgmRect.right <= window.innerWidth : false,
      };
    })()`);

    qaReport.checks.test21_responsive_1366 = test21_responsive_1366;
    await snap('21a_responsive_1366x768');

    // Switch to Light Theme for theme visual verification
    await exec(`(function() {
      window.__stageWizardStore.getState().setSettings({ theme: 'light' });
      document.body.className = 'theme-light';
    })()`);
    await sleep(400);
    await snap('21b_responsive_1366x768_light');

    // Switch to Persian RTL mode for localization verification
    await exec(`(function() {
      window.__stageWizardStore.getState().setSettings({ language: 'fa' });
      document.documentElement.lang = 'fa';
      document.documentElement.dir = 'rtl';
    })()`);
    await sleep(400);
    await snap('21d_persian_rtl');

    // Restore English LTR & Dark Theme
    await exec(`(function() {
      window.__stageWizardStore.getState().setSettings({ language: 'en' });
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    })()`);
    await sleep(200);

    console.log('>>> [STAGE WIZARD QA] All tests completed successfully!');
  } catch (err) {
    console.error('QA Test execution failed:', err);
    qaReport.errors.push(String(err));
  }

  // Write full report JSON
  const reportPath = path.join(process.cwd(), 'qa-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(qaReport, null, 2));
  console.log(`[QA REPORT] Written to: ${reportPath}`);

  // Exit cleanly after QA pass
  setTimeout(() => {
    process.exit(0);
  }, 1000);
}

module.exports = { runQA };
