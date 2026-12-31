/**
 * Shader Preview App (v2 IDE) — Cocos Creator 2.4.x Live Material & Effect Reviewer
 *
 * Layout:
 *  - LEFT DOCK:   Pro Themed Code Editor (.effect YAML+GLSL IntelliSense, .mtl JSON theme, GLSL Vert/Frag review)
 *  - CENTER:      Live WebGL Preview Viewport + Split A/B Wipe + Transport Bar
 *  - RIGHT DOCK:  Cocos 2.4 Material Inspector (Properties, Stage, Info)
 *  - BOTTOM DOCK: Large-Icon Project Assets (Priority-Queued Baked Shader Previews + Dynamic Images) & Nearby Log Panel
 */
(function () {
  'use strict';

  var Compiler = window.CocosShaderCompiler;
  var CodeEditorLib = window.ShaderCodeEditor;
  var RendererClass = window.ShaderWebGLRenderer;
  var BuiltinTex = window.ShaderBuiltinTextures;
  var BakerLib = window.ShaderThumbnailBaker;
  var LiveBridgeLib = window.ShaderLiveBridge;

  function $(id) { return document.getElementById(id); }

  var els = {
    codeDock: $('codeDock'),
    leftResizer: $('leftResizer'),
    rightSidebar: $('rightSidebar'),
    rightResizer: $('rightResizer'),
    bottomDock: $('bottomDock'),
    bottomResizer: $('bottomResizer'),
    btnToggleCodeDock: $('btnToggleCodeDock'),
    btnToggleBottomDock: $('btnToggleBottomDock'),
    btnToggleInspector: $('btnToggleInspector'),
    activeShaderTitle: $('activeShaderTitle'),
    compileBadge: $('compileBadge'),
    btnModePreview: $('btnModePreview'),
    btnModeSplit: $('btnModeSplit'),
    btnMcpStatus: $('btnMcpStatus'),
    mcpStatusDot: $('mcpStatusDot'),
    mcpStatusText: $('mcpStatusText'),
    btnOpenFiles: $('btnOpenFiles'),
    btnSaveChanges: $('btnSaveChanges'),
    dirtyBadge: $('dirtyBadge'),
    btnScreenshot: $('btnScreenshot'),
    fileInput: $('fileInput'),
    imageFileInput: $('imageFileInput'),
    backdropFileInput: $('backdropFileInput'),
    editorThemeSelect: $('editorThemeSelect'),
    codeTabsBar: $('codeTabsBar'),
    codeTempTabs: $('codeTempTabs'),
    chkLiveCompile: $('chkLiveCompile'),
    btnApplyCode: $('btnApplyCode'),
    btnRevertCode: $('btnRevertCode'),
    btnCopyCode: $('btnCopyCode'),
    btnToggleWrap: $('btnToggleWrap'),
    btnToggleVim: $('btnToggleVim'),
    codeCompileInfo: $('codeCompileInfo'),
    codeEditorMount: $('codeEditorMount'),
    codeVimModeBadge: $('codeVimModeBadge'),
    codeVimPending: $('codeVimPending'),
    codeCursorPos: $('codeCursorPos'),
    codeScopeBadge: $('codeScopeBadge'),
    codeSignatureHint: $('codeSignatureHint'),
    viewportContainer: $('viewportContainer'),
    glCanvas: $('glCanvas'),
    splitCurtainOverlay: $('splitCurtainOverlay'),
    splitLine: $('splitLine'),
    diskConflictBanner: $('diskConflictBanner'),
    diskConflictMsg: $('diskConflictMsg'),
    btnConflictReload: $('btnConflictReload'),
    btnConflictKeep: $('btnConflictKeep'),
    errorBanner: $('errorBanner'),
    errorBannerText: $('errorBannerText'),
    btnOpenErrorLog: $('btnOpenErrorLog'),
    liveToast: $('liveToast'),
    emptyDropZone: $('emptyDropZone'),
    btnEmptyOpen: $('btnEmptyOpen'),
    btnEmptySample: $('btnEmptySample'),
    hudTopLeft: $('hudTopLeft'),
    hudFlavorPill: $('hudFlavorPill'),
    hudTexturePill: $('hudTexturePill'),
    btnHudSwapImage: $('btnHudSwapImage'),
    customBgColor: $('customBgColor'),
    btnToggleBounds: $('btnToggleBounds'),
    hudQuadDims: $('hudQuadDims'),
    hudFps: $('hudFps'),
    hudZoom: $('hudZoom'),
    btnZoom100: $('btnZoom100'),
    btnZoomFit: $('btnZoomFit'),
    btnPlayPause: $('btnPlayPause'),
    btnResetTime: $('btnResetTime'),
    btnStepBack: $('btnStepBack'),
    btnStepFwd: $('btnStepFwd'),
    timeNumericInput: $('timeNumericInput'),
    timeBindStatus: $('timeBindStatus'),
    speedPills: $('speedPills'),
    techPassSection: $('techPassSection'),
    techniqueSelect: $('techniqueSelect'),
    passSelect: $('passSelect'),
    definesCountBadge: $('definesCountBadge'),
    definesGrid: $('definesGrid'),
    samplersCountBadge: $('samplersCountBadge'),
    samplersContainer: $('samplersContainer'),
    uniformsCountBadge: $('uniformsCountBadge'),
    btnResetUniforms: $('btnResetUniforms'),
    uniformsContainer: $('uniformsContainer'),
    quadSizeMode: $('quadSizeMode'),
    quadWidthInput: $('quadWidthInput'),
    quadHeightInput: $('quadHeightInput'),
    quadSizePresets: $('quadSizePresets'),
    meshSubdivSelect: $('meshSubdivSelect'),
    vertexColorPicker: $('vertexColorPicker'),
    vertexAlphaSlider: $('vertexAlphaSlider'),
    vertexAlphaVal: $('vertexAlphaVal'),
    darkColorPicker: $('darkColorPicker'),
    darkAlphaSlider: $('darkAlphaSlider'),
    darkAlphaVal: $('darkAlphaVal'),
    blendOverrideSelect: $('blendOverrideSelect'),
    cullOverrideSelect: $('cullOverrideSelect'),
    dynTextString: $('dynTextString'),
    dynTextSize: $('dynTextSize'),
    dynTextStrokeW: $('dynTextStrokeW'),
    dynTextFill: $('dynTextFill'),
    dynTextStroke: $('dynTextStroke'),
    btnApplyDynText: $('btnApplyDynText'),
    chkSimAtlasUv: $('chkSimAtlasUv'),
    uvRectU: $('uvRectU'),
    uvRectV: $('uvRectV'),
    uvRectW: $('uvRectW'),
    uvRectH: $('uvRectH'),
    chkBackdropEnabled: $('chkBackdropEnabled'),
    btnPickBackdrop: $('btnPickBackdrop'),
    backdropOpacitySlider: $('backdropOpacitySlider'),
    infoMetaGrid: $('infoMetaGrid'),
    infoCommentsPre: $('infoCommentsPre'),
    infoPipelineGrid: $('infoPipelineGrid'),
    bottomTabShaders: $('bottomTabShaders'),
    bottomTabImages: $('bottomTabImages'),
    bottomTabLog: $('bottomTabLog'),
    shaderCountPill: $('shaderCountPill'),
    imageCountPill: $('imageCountPill'),
    logErrorBadge: $('logErrorBadge'),
    bottomToolsShaders: $('bottomToolsShaders'),
    bottomToolsImages: $('bottomToolsImages'),
    bottomToolsLog: $('bottomToolsLog'),
    bottomPanelShaders: $('bottomPanelShaders'),
    bottomPanelImages: $('bottomPanelImages'),
    bottomPanelLog: $('bottomPanelLog'),
    shaderSearch: $('shaderSearch'),
    shaderFilterPills: $('shaderFilterPills'),
    bakeQueuePill: $('bakeQueuePill'),
    bakeQueueLabel: $('bakeQueueLabel'),
    bakeBarFill: $('bakeBarFill'),
    btnToggleBakePause: $('btnToggleBakePause'),
    btnRebakeAll: $('btnRebakeAll'),
    shaderIconSize: $('shaderIconSize'),
    btnRefreshWorkspace: $('btnRefreshWorkspace'),
    shaderIconGrid: $('shaderIconGrid'),
    activeSamplerSelect: $('activeSamplerSelect'),
    imageSearch: $('imageSearch'),
    imageFolderFilter: $('imageFolderFilter'),
    quickTextBar: $('quickTextBar'),
    quickTextInput: $('quickTextInput'),
    btnUploadImage: $('btnUploadImage'),
    builtinTextureGrid: $('builtinTextureGrid'),
    workspaceImageGrid: $('workspaceImageGrid'),
    wsImageFilteredCount: $('wsImageFilteredCount'),
    btnLoadMoreImages: $('btnLoadMoreImages'),
    logFilterPills: $('logFilterPills'),
    btnClearLog: $('btnClearLog'),
    logEntriesList: $('logEntriesList'),
    globalDropOverlay: $('globalDropOverlay'),
    mcpModal: $('mcpModal'),
    btnCloseMcpModal: $('btnCloseMcpModal'),
    btnCloseMcpModalFooter: $('btnCloseMcpModalFooter'),
    chkAutoReload: $('chkAutoReload'),
    mcpEndpointsBox: $('mcpEndpointsBox'),
    mcpConfigSnippet: $('mcpConfigSnippet'),
    btnCopyMcpConfig: $('btnCopyMcpConfig'),
    saveModal: $('saveModal'),
    btnCloseSaveModal: $('btnCloseSaveModal'),
    saveModalSummary: $('saveModalSummary'),
    saveTargetsList: $('saveTargetsList'),
    btnDownloadMtl: $('btnDownloadMtl'),
    btnDownloadEffect: $('btnDownloadEffect'),
    btnSaveToDisk: $('btnSaveToDisk')
  };

  // ===========================================================================
  // Core Engine Instances & State
  // ===========================================================================
  var renderer = new RendererClass(els.glCanvas);

  var state = {
    serverAvailable: false,
    customChunks: {},

    workspaceShaders: [],
    workspaceImages: [],
    workspaceImageFolders: [],
    shaderFilter: 'all',
    imagePageLimit: 72,
    bottomTab: 'shaders', // 'shaders' | 'images' | 'log'
    logFilter: 'all',
    logs: [],
    errorLogCount: 0,

    activeItem: null,
    effectName: '',
    effectRelPath: null,
    effectUuid: null,
    effectSource: '',
    origEffectSource: '',
    parsedEffect: null,
    techniqueIndex: 0,
    passIndex: 0,

    mtlName: '',
    mtlRelPath: null,
    mtlRaw: null,
    origMtlJson: '',

    defines: {},
    origDefines: {},
    values: {},
    origValues: {},
    colorModeOverride: {},
    timeBindings: {},

    effectDirty: false,
    mtlDirty: false,

    userPinnedMainImage: false,
    activeSamplerTarget: 'texture',
    activeImageRelPath: null,
    dynText: {
      text: 'HERO TOWER',
      fontSize: 56,
      strokeWidth: 8,
      fill: '#ffffff',
      stroke: '#140c1f'
    },

    viewMode: 'preview', // 'preview' | 'split'
    codeTab: 'effect',   // 'effect' | 'mtl' | 'vert' | 'frag' | 'chunk:<name>'
    tempBuffers: [],     // [{ id: 'chunk:cc-global', chunkName, title, source, isWorkspace }]
    jumpBackStack: [],   // [{ tab, offset, scrollTop }]
    jumpForwardStack: [],
    vimStatusMessage: '',
    bgMode: 'checker',
    customBgHex: '#1e2230',
    quadSizeMode: 'auto',

    playing: true,
    time: 0,
    speed: 1.0,
    frameCount: 0,
    lastRafTs: 0,
    fpsSamples: [],
    pendingDiskChange: null
  };

  var toastTimer = null;
  var liveCompileTimer = null;
  var bakerIdleResumeTimer = null;
  var userManuallyPausedBake = false;
  var liveBridge = null;
  var codeEditor = null;
  var baker = null;
  var isSyncingCodeProgrammatically = false;

  // ===========================================================================
  // Helpers
  // ===========================================================================
  function cloneVal(v) { return Array.isArray(v) ? v.slice() : v; }

  function valuesEqual(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) {
        if (Math.abs((Number(a[i]) || 0) - (Number(b[i]) || 0)) > 1e-5) return false;
      }
      return true;
    }
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-5;
    return a === b;
  }

  function rgb01ToHex(r, g, b) {
    function c(n) {
      var v = Math.max(0, Math.min(255, Math.round((Number(n) || 0) * 255)));
      return (v < 16 ? '0' : '') + v.toString(16);
    }
    return '#' + c(r) + c(g) + c(b);
  }

  function hexToRgb01(hex) {
    var s = String(hex || '#ffffff').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (s.length !== 6) return [1, 1, 1];
    return [
      parseInt(s.slice(0, 2), 16) / 255,
      parseInt(s.slice(2, 4), 16) / 255,
      parseInt(s.slice(4, 6), 16) / 255
    ];
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, duration) {
    els.liveToast.textContent = msg;
    els.liveToast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.liveToast.classList.add('hidden'); }, duration || 2400);
  }

  function getActivePass() {
    if (!state.parsedEffect || !state.parsedEffect.techniques) return null;
    var tech = state.parsedEffect.techniques[state.techniqueIndex] || state.parsedEffect.techniques[0];
    if (!tech || !tech.passes) return null;
    return tech.passes[state.passIndex] || tech.passes[0] || null;
  }

  function countDirtyChanges() {
    var count = 0;
    if (state.effectDirty) count++;
    var pass = getActivePass();
    if (pass) {
      for (var i = 0; i < pass.properties.length; i++) {
        var p = pass.properties[i];
        if (p.isSampler) continue;
        if (!valuesEqual(state.values[p.name], state.origValues[p.name])) count++;
      }
      for (var d = 0; d < pass.defines.length; d++) {
        var dn = pass.defines[d];
        if (!!state.defines[dn] !== !!state.origDefines[dn]) count++;
      }
    }
    state.mtlDirty = count > (state.effectDirty ? 1 : 0);
    return count;
  }

  function updateDirtyUI() {
    var n = countDirtyChanges();
    els.btnSaveChanges.disabled = !state.parsedEffect;
    if (n > 0) {
      els.dirtyBadge.textContent = String(n);
      els.dirtyBadge.classList.remove('hidden');
    } else {
      els.dirtyBadge.classList.add('hidden');
    }
    if (liveBridge) liveBridge.scheduleStatePush();
  }

  function getWatchedFilesList() {
    var list = [];
    if (state.effectRelPath) list.push(state.effectRelPath);
    if (state.mtlRelPath) list.push(state.mtlRelPath);
    if (state.activeImageRelPath) list.push(state.activeImageRelPath);
    return list;
  }

  // Temporarily yield background baking while user is actively typing/editing
  function pauseBakerBriefly() {
    if (!baker || userManuallyPausedBake) return;
    baker.setPaused(true);
    if (bakerIdleResumeTimer) clearTimeout(bakerIdleResumeTimer);
    bakerIdleResumeTimer = setTimeout(function () {
      bakerIdleResumeTimer = null;
      if (!userManuallyPausedBake && baker) baker.setPaused(false);
    }, 900);
  }

  // ===========================================================================
  // Bottom Log Panel (Nearby Project Assets) with Click-to-Jump Error Lines
  // ===========================================================================
  function formatClockNow() {
    var d = new Date();
    function pad(n) { return n < 10 ? ('0' + n) : String(n); }
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function appendLog(level, message, jumpMeta) {
    state.logs.unshift({
      time: formatClockNow(),
      level: level || 'info', // 'ok' | 'info' | 'warn' | 'error'
      message: String(message || ''),
      jump: jumpMeta || null   // { tab: 'vert'|'frag'|'effect', line: N }
    });
    if (state.logs.length > 120) state.logs.pop();
    if (level === 'error') state.errorLogCount++;
    updateLogBadge();
    renderLogPanel();
  }

  function updateLogBadge() {
    if (state.errorLogCount > 0) {
      els.logErrorBadge.textContent = String(state.errorLogCount);
      els.logErrorBadge.className = 'mini-count err-count';
    } else {
      els.logErrorBadge.classList.add('hidden');
    }
  }

  function renderLogPanel() {
    var f = state.logFilter;
    var items = state.logs.filter(function (entry) {
      if (f === 'error') return entry.level === 'error' || entry.level === 'warn';
      if (f === 'info') return entry.level === 'info' || entry.level === 'ok';
      return true;
    });

    if (items.length === 0) {
      els.logEntriesList.innerHTML = '<div class="empty-hint">No log entries matching filter.</div>';
      return;
    }

    var frag = document.createDocumentFragment();
    items.forEach(function (entry) {
      var row = document.createElement('div');
      row.className = 'log-row ' + entry.level;
      row.innerHTML =
        '<span class="log-time">' + entry.time + '</span>' +
        '<span class="log-tag ' + entry.level + '">' + entry.level + '</span>' +
        '<span class="log-msg">' + escapeHtml(entry.message) + '</span>';

      if (entry.jump && entry.jump.line > 0) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'log-jump-btn';
        btn.textContent = 'Jump ' + entry.jump.tab.toUpperCase() + ':' + entry.jump.line;
        btn.addEventListener('click', function () {
          if (els.codeDock.classList.contains('collapsed')) toggleCodeDock(true);
          switchCodeTab(entry.jump.tab);
          if (codeEditor) codeEditor.jumpToLine(entry.jump.line);
        });
        row.appendChild(btn);
      }

      frag.appendChild(row);
    });

    els.logEntriesList.innerHTML = '';
    els.logEntriesList.appendChild(frag);
  }

  // ===========================================================================
  // Left Code Editor Panel (Pro Syntax Highlighting + Wrap + Neovim Vim + Readonly Lib Tabs)
  // ===========================================================================
  function getOrderedCodeTabs() {
    var base = ['effect', 'mtl', 'vert', 'frag'];
    state.tempBuffers.forEach(function (b) { base.push(b.id); });
    return base;
  }

  function findTempBuffer(tabId) {
    return state.tempBuffers.find(function (b) { return b.id === tabId; }) || null;
  }

  function renderTempCodeTabs() {
    if (!els.codeTempTabs) return;
    var frag = document.createDocumentFragment();
    state.tempBuffers.forEach(function (buf) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-tab code-tab-temp' + (state.codeTab === buf.id ? ' active' : '');
      btn.dataset.codetab = buf.id;
      btn.title = (buf.isWorkspace ? 'Readonly Workspace Chunk: ' : 'Readonly Cocos 2.4 Built-in Chunk: ') + buf.title + ' (Tab+c / :q to close)';

      var lock = document.createElement('span');
      lock.className = 'code-tab-ro';
      lock.textContent = 'RO';

      var lbl = document.createElement('span');
      lbl.textContent = buf.title;

      var closeX = document.createElement('span');
      closeX.className = 'code-tab-close';
      closeX.textContent = '×';
      closeX.title = 'Close readonly buffer tab';
      closeX.addEventListener('click', function (e) {
        e.stopPropagation();
        closeTempBuffer(buf.id);
      });

      btn.appendChild(lock);
      btn.appendChild(lbl);
      btn.appendChild(closeX);

      btn.addEventListener('click', function () {
        switchCodeTab(buf.id);
      });
      btn.addEventListener('auxclick', function (e) {
        if (e.button === 1) {
          e.preventDefault();
          closeTempBuffer(buf.id);
        }
      });

      frag.appendChild(btn);
    });
    els.codeTempTabs.innerHTML = '';
    els.codeTempTabs.appendChild(frag);
  }

  function openTempChunkBuffer(def, fromLoc) {
    var tabId = 'chunk:' + def.chunkName;
    if (fromLoc) {
      state.jumpBackStack.push({
        tab: fromLoc.bufferId || state.codeTab,
        offset: fromLoc.offset || 0,
        scrollTop: fromLoc.scrollTop || 0
      });
      if (state.jumpBackStack.length > 50) state.jumpBackStack.shift();
      state.jumpForwardStack.length = 0;
    }

    var existing = findTempBuffer(tabId);
    if (!existing) {
      state.tempBuffers.push({
        id: tabId,
        chunkName: def.chunkName,
        title: def.title || ('<' + def.chunkName + '>'),
        source: def.source || '',
        isWorkspace: !!def.isWorkspace
      });
      renderTempCodeTabs();
    } else {
      existing.source = def.source || existing.source;
    }

    switchCodeTab(tabId);
    if (codeEditor) {
      codeEditor.jumpToLine(def.line || 1, def.col || 1);
    }
    var activeTabEl = els.codeTempTabs && els.codeTempTabs.querySelector('[data-codetab="' + CSS.escape(tabId) + '"]');
    if (activeTabEl) activeTabEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    showToast('Readonly ' + (def.title || tabId) + ' · gb / Ctrl+O back · Tab+c close', 2200);
  }

  function closeTempBuffer(tabId) {
    var idx = state.tempBuffers.findIndex(function (b) { return b.id === tabId; });
    if (idx < 0) return false;
    state.tempBuffers.splice(idx, 1);
    renderTempCodeTabs();

    if (state.codeTab === tabId) {
      var fallback = 'effect';
      for (var i = state.jumpBackStack.length - 1; i >= 0; i--) {
        var cand = state.jumpBackStack[i];
        if (cand.tab !== tabId && (!cand.tab.startsWith('chunk:') || findTempBuffer(cand.tab))) {
          fallback = cand.tab;
          state.jumpBackStack.splice(i, 1);
          switchCodeTab(fallback);
          if (codeEditor) codeEditor.restorePosition(cand.offset, cand.scrollTop);
          return true;
        }
      }
      switchCodeTab(fallback);
    }
    return true;
  }

  function handleGoToDefinition(evt) {
    if (!evt || !evt.definition) return;
    var def = evt.definition;
    var from = evt.from;

    if (def.type === 'chunk') {
      openTempChunkBuffer(def, from);
      return;
    }

    if (from) {
      state.jumpBackStack.push({
        tab: from.bufferId || state.codeTab,
        offset: from.offset || 0,
        scrollTop: from.scrollTop || 0
      });
      if (state.jumpBackStack.length > 50) state.jumpBackStack.shift();
      state.jumpForwardStack.length = 0;
    }

    if (def.type === 'effect' && state.codeTab !== 'effect') {
      switchCodeTab('effect');
    }
    if (codeEditor) {
      codeEditor.jumpToLine(def.line || 1, def.col || 1);
    }
  }

  function jumpInHistory(back) {
    var srcStack = back ? state.jumpBackStack : state.jumpForwardStack;
    var dstStack = back ? state.jumpForwardStack : state.jumpBackStack;
    if (srcStack.length === 0 || !codeEditor) {
      showToast(back ? 'Jump list empty' : 'At newest jump');
      return;
    }

    var target = null;
    while (srcStack.length > 0) {
      var candidate = srcStack.pop();
      if (!candidate.tab.startsWith('chunk:') || findTempBuffer(candidate.tab)) {
        target = candidate;
        break;
      }
    }
    if (!target) {
      showToast(back ? 'No previous open buffer' : 'No next open buffer');
      return;
    }

    dstStack.push({
      tab: state.codeTab,
      offset: codeEditor.getCursorOffset(),
      scrollTop: codeEditor.getScrollTop()
    });
    if (state.codeTab !== target.tab) switchCodeTab(target.tab);
    codeEditor.restorePosition(target.offset, target.scrollTop);
  }

  function syncWrapToggleUI(isWrap) {
    if (!els.btnToggleWrap) return;
    els.btnToggleWrap.classList.toggle('active', !!isWrap);
    els.btnToggleWrap.setAttribute('aria-pressed', isWrap ? 'true' : 'false');
  }

  function syncVimToggleUI(st) {
    var isOn = !!(st && st.enabled);
    if (els.btnToggleVim) {
      els.btnToggleVim.classList.toggle('active', isOn);
      els.btnToggleVim.setAttribute('aria-pressed', isOn ? 'true' : 'false');
    }
    if (els.codeVimModeBadge) {
      els.codeVimModeBadge.classList.toggle('hidden', !isOn);
      if (isOn) {
        var m = st.mode || 'normal';
        var labelMap = { normal: 'NORMAL', insert: 'INSERT', visual: 'VISUAL', 'visual-line': 'V-LINE', replace: 'REPLACE' };
        els.codeVimModeBadge.textContent = labelMap[m] || m.toUpperCase();
        els.codeVimModeBadge.className = 'code-vim-badge mode-' + m;
      }
    }
    if (els.codeVimPending) {
      var pend = isOn && st.pending ? st.pending : '';
      els.codeVimPending.textContent = pend;
      els.codeVimPending.classList.toggle('hidden', !pend);
    }
    state.vimStatusMessage = (isOn && st && st.message) ? st.message : '';
    if (state.vimStatusMessage) {
      els.codeSignatureHint.textContent = state.vimStatusMessage;
      els.codeSignatureHint.title = state.vimStatusMessage;
    }
  }

  function initCodeEditor() {
    codeEditor = CodeEditorLib.create(els.codeEditorMount, {
      getExtraContext: function () {
        var pass = getActivePass();
        return {
          customChunks: state.customChunks,
          effectProperties: pass ? pass.properties : [],
          effectSource: state.effectSource || ''
        };
      },
      onChange: function () {
        if (isSyncingCodeProgrammatically) return;
        pauseBakerBriefly();
        if (!els.chkLiveCompile.checked) return;
        if (liveCompileTimer) clearTimeout(liveCompileTimer);
        liveCompileTimer = setTimeout(applyCodeEditorChanges, 240);
      },
      onCursor: function (info) {
        els.codeCursorPos.textContent = 'Ln ' + info.line + ', Col ' + info.col;
        var tempBuf = findTempBuffer(state.codeTab);
        els.codeScopeBadge.textContent = tempBuf ? ('RO · ' + tempBuf.title) : (info.scope || 'Effect');
        if (state.vimStatusMessage) {
          els.codeSignatureHint.textContent = state.vimStatusMessage;
          els.codeSignatureHint.title = state.vimStatusMessage;
          return;
        }
        if (info.info) {
          var hint = info.info.detail
            ? (info.info.label + ' — ' + info.info.detail + (info.info.doc ? (' · ' + info.info.doc) : ''))
            : (info.info.label + (info.info.doc ? (' — ' + info.info.doc) : ''));
          els.codeSignatureHint.textContent = hint;
          els.codeSignatureHint.title = hint;
        } else if (tempBuf) {
          els.codeSignatureHint.textContent = 'Readonly chunk · K hover · gd follow include · gb/Ctrl+O back · Tab+c close';
          els.codeSignatureHint.title = els.codeSignatureHint.textContent;
        } else {
          els.codeSignatureHint.textContent = state.codeTab === 'vert' || state.codeTab === 'frag'
            ? 'Read-only transpiled WebGL1 review'
            : (codeEditor && codeEditor.getVimEnabled()
              ? 'K hover · gd def · Space+rn rename · Ctrl+K/J move line · Space Space w wrap'
              : 'Ctrl+Space IntelliSense · F2 rename · F12 go-to-def · Ctrl+Enter compile');
          els.codeSignatureHint.title = els.codeSignatureHint.textContent;
        }
      },
      onCompileShortcut: function () {
        applyCodeEditorChanges();
      },
      onSaveShortcut: function () {
        openSaveModal();
      },
      onGoToDefinition: handleGoToDefinition,
      onJumpBack: function () { jumpInHistory(true); },
      onJumpForward: function () { jumpInHistory(false); },
      onSwitchTabDelta: function (delta) {
        var tabs = getOrderedCodeTabs();
        var idx = tabs.indexOf(state.codeTab);
        if (idx < 0) idx = 0;
        var next = (idx + delta + tabs.length) % tabs.length;
        switchCodeTab(tabs[next]);
        if (codeEditor) codeEditor.focus();
      },
      onCloseTempTab: function () {
        if (state.codeTab.startsWith('chunk:')) {
          closeTempBuffer(state.codeTab);
          showToast('Closed readonly buffer tab');
        } else {
          showToast('Cannot close primary tab');
        }
      },
      onWrapChange: function (isWrap) {
        syncWrapToggleUI(isWrap);
      },
      onVimStateChange: function (st) {
        syncVimToggleUI(st);
      }
    });

    els.editorThemeSelect.value = codeEditor.getTheme();
    syncWrapToggleUI(codeEditor.getWrap());
    syncVimToggleUI(codeEditor.getVimState());
  }

  function serializeCurrentMaterial() {
    var pass = getActivePass();
    return Compiler.serializeMaterial(state.mtlRaw, {
      name: state.mtlName || state.effectName || 'CustomMaterial',
      effectUuid: state.effectUuid,
      techniqueIndex: state.techniqueIndex,
      defines: state.defines,
      properties: pass ? pass.properties : [],
      values: state.values
    });
  }

  function switchCodeTab(tab) {
    state.codeTab = tab;
    document.querySelectorAll('.code-tab').forEach(function (x) {
      x.classList.toggle('active', x.dataset.codetab === tab);
    });
    syncCodeEditorView(true);
  }

  function syncCodeEditorView(forceOverwrite) {
    if (!codeEditor) return;
    var tab = state.codeTab;
    var tempBuf = findTempBuffer(tab);
    var isReadOnly = (tab === 'vert' || tab === 'frag' || !!tempBuf);
    els.btnApplyCode.disabled = isReadOnly;
    els.btnRevertCode.disabled = isReadOnly;

    var targetLang = tab === 'mtl' ? 'json' : (isReadOnly ? 'glsl' : 'effect');
    codeEditor.setMode(targetLang, isReadOnly, tab);

    // Collect error lines matching current tab
    var errLines = [];
    if (!tempBuf && !renderer.lastCompile.ok && Array.isArray(renderer.lastCompile.errors)) {
      renderer.lastCompile.errors.forEach(function (e) {
        if ((tab === 'vert' && e.stage === 'vert') || (tab === 'frag' && e.stage === 'frag')) {
          (e.lines || []).forEach(function (l) { if (l.rawLine > 0) errLines.push(l.rawLine); });
        }
      });
    }
    codeEditor.setErrorLines(errLines);

    var text = '';
    if (tempBuf) text = tempBuf.source || '';
    else if (tab === 'effect') text = state.effectSource || '';
    else if (tab === 'mtl') text = serializeCurrentMaterial();
    else if (tab === 'vert') text = renderer.lastCompile.vertSrc || '// Not compiled yet';
    else if (tab === 'frag') text = renderer.lastCompile.fragSrc || '// Not compiled yet';

    var editorTextarea = els.codeEditorMount.querySelector('textarea');
    if (forceOverwrite || document.activeElement !== editorTextarea) {
      isSyncingCodeProgrammatically = true;
      codeEditor.setValue(text, true);
      isSyncingCodeProgrammatically = false;
    }
  }

  function applyCodeEditorChanges() {
    if (!codeEditor) return;
    var tab = state.codeTab;
    var content = codeEditor.getValue();

    if (tab === 'effect') {
      state.effectSource = content;
      state.effectDirty = (content !== state.origEffectSource);

      var prevVals = Object.assign({}, state.values);
      var prevDefs = Object.assign({}, state.defines);
      var prevTimeBinds = Object.assign({}, state.timeBindings);

      state.parsedEffect = Compiler.parseEffect(content, { customChunks: state.customChunks });
      var pass = getActivePass();
      if (pass) {
        pass.defines.forEach(function (d) {
          if (Object.prototype.hasOwnProperty.call(prevDefs, d)) state.defines[d] = prevDefs[d];
          else state.defines[d] = (d === 'USE_TEXTURE' && pass.flavor !== 'spine');
        });
        pass.properties.forEach(function (p) {
          if (p.isSampler) return;
          if (prevVals[p.name] !== undefined) state.values[p.name] = prevVals[p.name];
          else state.values[p.name] = cloneVal(p.defaultValue);
          if (state.origValues[p.name] === undefined) state.origValues[p.name] = cloneVal(p.defaultValue);
        });
        state.timeBindings = prevTimeBinds;
      }

      var compiled = compileActivePass();
      renderInspectorAll();
      updateDirtyUI();
      if (compiled && state.activeItem) snapshotActiveToBakerTile();
    } else if (tab === 'mtl') {
      try {
        var parsedMtl = Compiler.parseMaterial(content);
        state.mtlRaw = parsedMtl.raw;
        var pass2 = getActivePass();
        if (pass2) {
          pass2.defines.forEach(function (d) {
            if (Object.prototype.hasOwnProperty.call(parsedMtl.defines, d)) {
              state.defines[d] = !!parsedMtl.defines[d];
            }
          });
          pass2.properties.forEach(function (p) {
            if (p.isSampler) return;
            if (parsedMtl.props[p.name] !== undefined) {
              state.values[p.name] = cloneVal(parsedMtl.props[p.name]);
            }
          });
        }
        var ok2 = compileActivePass();
        renderInspectorAll();
        updateDirtyUI();
        els.codeCompileInfo.className = 'code-status ok';
        els.codeCompileInfo.textContent = '.mtl applied OK';
        if (ok2 && state.activeItem) snapshotActiveToBakerTile();
      } catch (err) {
        els.codeCompileInfo.className = 'code-status err';
        els.codeCompileInfo.textContent = 'JSON err: ' + err.message;
        appendLog('error', '.mtl JSON parse error: ' + err.message);
      }
    }
  }

  // ===========================================================================
  // Priority-Queued Offscreen Shader Thumbnail Baker & Large-Icon Grid
  // ===========================================================================
  function initBaker() {
    baker = BakerLib.create({
      size: 144,
      getCustomChunks: function () { return state.customChunks; },
      onThumbnailReady: function (itemId, result) {
        updateShaderTilePreviewDom(itemId, result);
      },
      onProgress: function (p) {
        var pct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 100;
        els.bakeBarFill.style.width = pct + '%';
        if (p.paused) {
          els.bakeQueuePill.className = 'bake-pill';
          els.bakeQueueLabel.textContent = 'Paused ' + p.done + '/' + p.total;
        } else if (p.remaining > 0) {
          els.bakeQueuePill.className = 'bake-pill baking';
          els.bakeQueueLabel.textContent = 'Baking ' + p.done + '/' + p.total;
        } else {
          els.bakeQueuePill.className = 'bake-pill ready';
          els.bakeQueueLabel.textContent = 'Baked ' + p.done + '/' + p.total;
        }
      }
    });
  }

  function updateShaderTilePreviewDom(itemId, result) {
    var tile = els.shaderIconGrid.querySelector('.shader-tile[data-shader-id="' + CSS.escape(itemId) + '"]');
    if (!tile) return;
    var box = tile.querySelector('.shader-tile-preview');
    if (!box) return;
    var badgeHtml = box.querySelector('.tile-badge-row');
    box.innerHTML = '';
    if (result && result.ok && result.dataUrl) {
      var img = document.createElement('img');
      img.src = result.dataUrl;
      img.alt = '';
      box.appendChild(img);
    } else if (result && !result.ok) {
      var errDiv = document.createElement('div');
      errDiv.className = 'tile-placeholder err';
      errDiv.textContent = 'ERR';
      box.appendChild(errDiv);
    } else {
      var ph = document.createElement('div');
      ph.className = 'tile-placeholder';
      ph.textContent = 'Queued…';
      box.appendChild(ph);
    }
    if (badgeHtml) box.appendChild(badgeHtml);
  }

  // Snapshot the main viewport render directly into the active tile's cached thumbnail (instant Priority 0!)
  function snapshotActiveToBakerTile() {
    if (!baker || !state.activeItem || !renderer.lastCompile.ok) return;
    var itemId = state.activeItem.id;
    var pass = getActivePass();
    requestAnimationFrame(function () {
      if (!state.activeItem || state.activeItem.id !== itemId || !renderer.lastCompile.ok) return;
      renderFrameNow(0.016);
      var mini = document.createElement('canvas');
      mini.width = 144; mini.height = 144;
      var ctx = mini.getContext('2d');
      var src = renderer.canvas;
      var scale = Math.min(144 / Math.max(1, src.width), 144 / Math.max(1, src.height));
      var dw = src.width * scale;
      var dh = src.height * scale;
      ctx.drawImage(src, (144 - dw) / 2, (144 - dh) / 2, dw, dh);
      var url = mini.toDataURL('image/webp', 0.85);
      if (!url || !url.startsWith('data:image/')) url = mini.toDataURL('image/png');
      baker.setExternalThumbnail(itemId, url, true, pass ? pass.flavor : 'sprite');
    });
  }

  function getCatalogAllItems() {
    var builtins = Compiler.BUILTIN_EFFECTS_24.map(function (b) {
      return {
        id: b.id,
        kind: 'builtin',
        name: b.name,
        relPath: 'Cocos 2.4 Built-in',
        folder: 'builtin',
        flavor: b.name.indexOf('spine') >= 0 ? 'spine' : (b.name.indexOf('label') >= 0 ? 'label' : 'sprite'),
        builtinEffectId: b.id,
        source: b.source,
        effectUuid: b.uuid
      };
    });
    return state.workspaceShaders.concat(builtins);
  }

  function renderShaderIconGrid() {
    var q = (els.shaderSearch.value || '').trim().toLowerCase();
    var f = state.shaderFilter;

    var materials = state.workspaceShaders.filter(function (it) { return it.kind === 'material'; });
    var effects = state.workspaceShaders.filter(function (it) { return it.kind === 'effect'; });
    var builtins = Compiler.BUILTIN_EFFECTS_24.map(function (b) {
      return {
        id: b.id,
        kind: 'builtin',
        name: b.name,
        relPath: 'Cocos 2.4 Built-in',
        folder: 'builtin',
        flavor: b.name.indexOf('spine') >= 0 ? 'spine' : (b.name.indexOf('label') >= 0 ? 'label' : 'sprite'),
        builtinEffectId: b.id,
        source: b.source,
        effectUuid: b.uuid
      };
    });

    function matchItem(it) {
      if (f === 'material' && it.kind !== 'material') return false;
      if (f === 'effect' && it.kind !== 'effect') return false;
      if (f === 'builtin' && it.kind !== 'builtin') return false;
      if (f === 'spine' && it.flavor !== 'spine') return false;
      if (f === 'procedural' && it.flavor !== 'procedural') return false;
      if (!q) return true;
      return (it.name || '').toLowerCase().includes(q)
        || (it.relPath || '').toLowerCase().includes(q)
        || (it.effectName || '').toLowerCase().includes(q)
        || (it.flavor || '').toLowerCase().includes(q);
    }

    var list;
    if (f === 'all') {
      list = materials.filter(matchItem)
        .concat(effects.filter(function (e) { return !e.paired && matchItem(e); }))
        .concat(builtins.filter(matchItem));
    } else if (f === 'effect') {
      list = effects.filter(matchItem);
    } else if (f === 'material') {
      list = materials.filter(matchItem);
    } else if (f === 'builtin') {
      list = builtins.filter(matchItem);
    } else {
      list = materials.concat(effects.filter(function (e) { return !e.paired; })).concat(builtins).filter(matchItem);
    }

    if (list.length === 0) {
      els.shaderIconGrid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1;">No matching shaders found.</div>';
      return;
    }

    var frag = document.createDocumentFragment();
    list.forEach(function (it) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shader-tile';
      if (state.activeItem && state.activeItem.id === it.id) btn.classList.add('active');
      btn.dataset.shaderId = it.id;
      btn.title = it.relPath + (it.headerComment ? ('\n' + it.headerComment) : '');

      var cached = baker ? baker.getCached(it.id) : null;

      var leftTag = it.kind === 'material' ? '<span class="kind-tag mtl">MTL</span>'
        : it.kind === 'effect' ? '<span class="kind-tag fx">FX</span>'
        : '<span class="kind-tag builtin">2.4</span>';

      var rightTag = it.flavor === 'spine' ? '<span class="kind-tag spine">SPINE</span>'
        : it.flavor === 'procedural' ? '<span class="kind-tag procedural">VFX</span>'
        : it.flavor === 'label' ? '<span class="kind-tag label">TEXT</span>'
        : '';

      var previewInner = cached && cached.ok && cached.dataUrl
        ? '<img src="' + cached.dataUrl + '" alt="" />'
        : (cached && !cached.ok
          ? '<div class="tile-placeholder err">ERR</div>'
          : '<div class="tile-placeholder">Queued…</div>');

      var sub = it.kind === 'material'
        ? (it.effectName ? (it.effectName + '.effect') : it.folder)
        : (it.folder || 'built-in');

      btn.innerHTML =
        '<div class="shader-tile-preview">' +
          previewInner +
          '<div class="tile-badge-row"><span>' + leftTag + '</span><span>' + rightTag + '</span></div>' +
        '</div>' +
        '<div class="shader-tile-meta">' +
          '<div class="shader-tile-name">' + escapeHtml(it.name) + '</div>' +
          '<div class="shader-tile-sub">' + escapeHtml(sub) + '</div>' +
        '</div>';

      // Hover promotes unbaked shader in queue; Click loads immediately as Priority 0!
      btn.addEventListener('pointerenter', function () {
        if (baker) baker.prioritize(it.id);
      });
      btn.addEventListener('click', function () {
        if (baker) baker.prioritize(it.id);
        loadCatalogItem(it);
      });

      frag.appendChild(btn);
    });

    els.shaderIconGrid.innerHTML = '';
    els.shaderIconGrid.appendChild(frag);
  }

  // ===========================================================================
  // Built-in & Workspace Dynamic Textures
  // ===========================================================================
  function renderBuiltinTexturesGrid() {
    var frag = document.createDocumentFragment();
    BuiltinTex.PRESETS.forEach(function (preset) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tex-tile';
      btn.dataset.builtinTex = preset.id;
      btn.title = preset.name + ' — ' + preset.desc;

      var thumbBox = document.createElement('div');
      thumbBox.className = 'tex-thumb-box';
      thumbBox.appendChild(BuiltinTex.createCanvas(preset.id, state.dynText));

      var lbl = document.createElement('span');
      lbl.className = 'tex-tile-name';
      lbl.textContent = preset.name;

      btn.appendChild(thumbBox);
      btn.appendChild(lbl);
      btn.addEventListener('click', function () {
        var sampler = els.activeSamplerSelect.value || 'texture';
        bindBuiltinTexture(sampler, preset.id, true);
        if (preset.id === 'text-label') {
          els.quickTextBar.classList.remove('hidden');
          els.quickTextInput.focus();
        }
      });
      frag.appendChild(btn);
    });
    els.builtinTextureGrid.innerHTML = '';
    els.builtinTextureGrid.appendChild(frag);
  }

  function bindBuiltinTexture(samplerName, kind, isUserAction) {
    var opts = kind === 'text-label' ? state.dynText : {};
    var canvas = BuiltinTex.createCanvas(kind, opts);
    var preset = BuiltinTex.PRESETS.find(function (p) { return p.id === kind; });
    var label = preset ? preset.name : kind;
    var wrap = (kind === 'noise' || kind === 'rainbow-lut') ? 'repeat' : 'clamp';
    renderer.setTexture(samplerName, canvas, {
      label: label,
      builtinKind: kind,
      filter: 'linear',
      wrap: wrap
    });
    if (samplerName === 'texture') {
      state.activeImageRelPath = null;
      if (isUserAction) state.userPinnedMainImage = true;
      els.hudTexturePill.textContent = 'tex: ' + label;
      applyAutoQuadSize(false);
    }
    highlightActiveTextureTile();
    renderSamplersInspector();
    if (isUserAction) {
      showToast('Bound ' + label + ' -> ' + samplerName);
      appendLog('info', 'Texture [' + samplerName + '] <- Built-in ' + label);
    }
    if (liveBridge) liveBridge.scheduleStatePush();
  }

  function bindImageUrl(samplerName, url, label, relPath, isUserAction) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        renderer.setTexture(samplerName, img, {
          label: label || 'Image',
          url: url,
          filter: 'linear',
          wrap: 'clamp'
        });
        if (samplerName === 'texture') {
          state.activeImageRelPath = relPath || null;
          if (isUserAction) state.userPinnedMainImage = true;
          els.hudTexturePill.textContent = 'tex: ' + (label || 'Image') + ' (' + img.naturalWidth + '×' + img.naturalHeight + ')';
          applyAutoQuadSize(isUserAction);
        }
        highlightActiveTextureTile();
        renderSamplersInspector();
        if (isUserAction) {
          showToast('Image -> ' + samplerName + ': ' + label);
          appendLog('info', 'Texture [' + samplerName + '] <- ' + (relPath || label) + ' (' + img.naturalWidth + '×' + img.naturalHeight + ')');
        }
        if (liveBridge) liveBridge.scheduleStatePush();
        resolve(img);
      };
      img.onerror = function () {
        showToast('Failed to load image: ' + label);
        appendLog('error', 'Failed to load image: ' + (relPath || url));
        reject(new Error('Image load failed: ' + url));
      };
      img.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + '_t=' + Date.now();
    });
  }

  function bindImageFile(samplerName, file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          renderer.setTexture(samplerName, img, {
            label: file.name || 'Pasted Image',
            url: '',
            filter: 'linear',
            wrap: 'clamp'
          });
          if (samplerName === 'texture') {
            state.activeImageRelPath = null;
            state.userPinnedMainImage = true;
            els.hudTexturePill.textContent = 'tex: ' + (file.name || 'Clipboard') + ' (' + img.naturalWidth + '×' + img.naturalHeight + ')';
            applyAutoQuadSize(true);
          }
          highlightActiveTextureTile();
          renderSamplersInspector();
          showToast('Bound ' + (file.name || 'Clipboard image') + ' -> ' + samplerName);
          appendLog('info', 'Texture [' + samplerName + '] <- Local ' + (file.name || 'Clipboard'));
          resolve(img);
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function highlightActiveTextureTile() {
    var sampler = els.activeSamplerSelect.value || 'texture';
    var entry = renderer.textures[sampler];
    var builtinId = entry ? entry.builtinKind : null;
    els.builtinTextureGrid.querySelectorAll('.tex-tile').forEach(function (el) {
      el.classList.toggle('active', !!builtinId && el.dataset.builtinTex === builtinId);
    });
    els.workspaceImageGrid.querySelectorAll('.tex-tile').forEach(function (el) {
      el.classList.toggle('active', !!state.activeImageRelPath && el.dataset.relPath === state.activeImageRelPath);
    });
  }

  function updateDynamicTextTexture(forceBind) {
    state.dynText.text = els.dynTextString.value || 'HERO TOWER';
    state.dynText.fontSize = Math.max(16, Math.min(120, Number(els.dynTextSize.value) || 56));
    state.dynText.strokeWidth = Math.max(0, Math.min(24, Number(els.dynTextStrokeW.value) || 0));
    state.dynText.fill = els.dynTextFill.value || '#ffffff';
    state.dynText.stroke = els.dynTextStroke.value || '#140c1f';
    els.quickTextInput.value = state.dynText.text;

    var curMain = renderer.textures.texture;
    if (forceBind || (curMain && curMain.builtinKind === 'text-label')) {
      bindBuiltinTexture('texture', 'text-label', !!forceBind);
    }
    var textTile = els.builtinTextureGrid.querySelector('[data-builtin-tex="text-label"] .tex-thumb-box');
    if (textTile) {
      textTile.innerHTML = '';
      textTile.appendChild(BuiltinTex.createCanvas('text-label', state.dynText));
    }
  }

  // ===========================================================================
  // Auto-Scan Workspace Assets
  // ===========================================================================
  async function scanWorkspace() {
    if (location.protocol === 'file:') {
      state.serverAvailable = false;
      renderShaderIconGrid();
      if (baker) baker.setItems(getCatalogAllItems());
      return;
    }

    try {
      var [shResp, imResp, chResp] = await Promise.all([
        fetch('/api/workspace-shaders', { cache: 'no-store' }),
        fetch('/api/workspace-images', { cache: 'no-store' }),
        fetch('/api/workspace-chunks', { cache: 'no-store' })
      ]);

      if (shResp.ok) {
        var shData = await shResp.json();
        state.serverAvailable = true;
        state.workspaceShaders = shData.items || [];
        var visibleCount = state.workspaceShaders.filter(function (i) { return i.kind === 'material' || !i.paired; }).length + Compiler.BUILTIN_EFFECTS_24.length;
        els.shaderCountPill.textContent = String(visibleCount);
        appendLog('info', 'Scanned workspace: ' + shData.materialCount + ' materials, ' + shData.effectCount + ' effects, ' + shData.chunkCount + ' custom chunks.');
      }

      if (imResp.ok) {
        var imData = await imResp.json();
        state.workspaceImages = imData.items || [];
        state.workspaceImageFolders = imData.folders || [];
        els.imageCountPill.textContent = String(state.workspaceImages.length);
        populateImageFolderFilter();
        renderWorkspaceImages();
      }

      if (chResp.ok) {
        var chData = await chResp.json();
        state.customChunks = chData.chunks || {};
      }
    } catch (_) {
      state.serverAvailable = false;
    }

    renderShaderIconGrid();
    if (baker) {
      // Queue primary visible catalog (materials + unpaired effects + built-ins) first so user sees all Large Icons light up fast!
      var primaryItems = state.workspaceShaders.filter(function (i) { return i.kind === 'material' || !i.paired; })
        .concat(Compiler.BUILTIN_EFFECTS_24.map(function (b) {
          return {
            id: b.id, kind: 'builtin', name: b.name, source: b.source, effectUuid: b.uuid,
            flavor: b.name.indexOf('spine') >= 0 ? 'spine' : (b.name.indexOf('label') >= 0 ? 'label' : 'sprite')
          };
        }));
      baker.setItems(primaryItems);
    }
  }

  function populateImageFolderFilter() {
    var prev = els.imageFolderFilter.value;
    var html = '<option value="">All folders (' + state.workspaceImages.length + ')</option>';
    state.workspaceImageFolders.forEach(function (f) {
      html += '<option value="' + escapeHtml(f.name) + '">' + escapeHtml(f.name) + ' (' + f.count + ')</option>';
    });
    els.imageFolderFilter.innerHTML = html;
    els.imageFolderFilter.value = prev;
  }

  function renderWorkspaceImages() {
    var q = (els.imageSearch.value || '').trim().toLowerCase();
    var folder = els.imageFolderFilter.value || '';
    var filtered = state.workspaceImages.filter(function (im) {
      if (folder && im.topGroup !== folder) return false;
      if (!q) return true;
      return im.name.toLowerCase().includes(q) || im.relPath.toLowerCase().includes(q);
    });

    els.wsImageFilteredCount.textContent = String(filtered.length);

    if (!state.serverAvailable && state.workspaceImages.length === 0) {
      els.workspaceImageGrid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1;">Run <code>node tools/shader-preview/server.js</code> to auto-scan project images, or drop / Ctrl+V paste any image!</div>';
      els.btnLoadMoreImages.classList.add('hidden');
      return;
    }

    if (filtered.length === 0) {
      els.workspaceImageGrid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1;">No matching workspace images</div>';
      els.btnLoadMoreImages.classList.add('hidden');
      return;
    }

    var shown = filtered.slice(0, state.imagePageLimit);
    var frag = document.createDocumentFragment();
    shown.forEach(function (im) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tex-tile';
      if (state.activeImageRelPath === im.relPath) btn.classList.add('active');
      btn.dataset.relPath = im.relPath;
      btn.title = im.relPath + (im.width ? (' (' + im.width + '×' + im.height + ')') : '');

      var box = document.createElement('div');
      box.className = 'tex-thumb-box';
      var img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.src = im.url;
      img.alt = im.name;
      box.appendChild(img);

      var nameEl = document.createElement('span');
      nameEl.className = 'tex-tile-name';
      nameEl.textContent = im.name;

      var dimsEl = document.createElement('span');
      dimsEl.className = 'tex-tile-dims';
      dimsEl.textContent = (im.width && im.height) ? (im.width + '×' + im.height) : im.ext.slice(1).toUpperCase();

      btn.appendChild(box);
      btn.appendChild(nameEl);
      btn.appendChild(dimsEl);
      btn.addEventListener('click', function () {
        var sampler = els.activeSamplerSelect.value || 'texture';
        bindImageUrl(sampler, im.url, im.fileName, im.relPath, true);
      });
      frag.appendChild(btn);
    });

    els.workspaceImageGrid.innerHTML = '';
    els.workspaceImageGrid.appendChild(frag);

    if (filtered.length > shown.length) {
      els.btnLoadMoreImages.textContent = 'Load more (' + (filtered.length - shown.length) + ' remaining)…';
      els.btnLoadMoreImages.classList.remove('hidden');
    } else {
      els.btnLoadMoreImages.classList.add('hidden');
    }
  }

  // ===========================================================================
  // Quad Sizing & Shader Loading
  // ===========================================================================
  function applyAutoQuadSize(refitCamera) {
    var pass = getActivePass();
    var mainTex = renderer.textures.texture;
    var w = renderer.quadWidth;
    var h = renderer.quadHeight;

    if (state.quadSizeMode === 'image' && mainTex) {
      w = Math.max(16, Math.min(2048, mainTex.width));
      h = Math.max(16, Math.min(2048, mainTex.height));
    } else if (state.quadSizeMode === 'auto') {
      if (pass && pass.flavor === 'procedural' && !state.userPinnedMainImage) {
        if (pass.quadHint) { w = pass.quadHint.width; h = pass.quadHint.height; }
        else if (/Atmosphere/i.test(state.effectName || '')) { w = 360; h = 640; }
        else { w = 256; h = 256; }
      } else if (mainTex && mainTex.width >= 32 && mainTex.height >= 32) {
        w = Math.max(32, Math.min(2048, mainTex.width));
        h = Math.max(32, Math.min(2048, mainTex.height));
      } else if (pass && pass.quadHint) {
        w = pass.quadHint.width; h = pass.quadHint.height;
      } else {
        w = 256; h = 256;
      }
    } else {
      return;
    }

    renderer.setQuadSize(w, h);
    els.quadWidthInput.value = String(renderer.quadWidth);
    els.quadHeightInput.value = String(renderer.quadHeight);
    els.hudQuadDims.textContent = renderer.quadWidth + '×' + renderer.quadHeight;
    if (refitCamera) {
      renderer.fitCamera(0.76);
      updateZoomHud();
    }
  }

  async function loadCatalogItem(item, opts) {
    var o = opts || {};
    try {
      // Immediately prioritize & avoid stalling on background baker
      pauseBakerBriefly();

      var effectSource = '';
      var mtlRaw = null;
      var effectRelPath = item.effectRelPath || null;
      var mtlRelPath = item.mtlRelPath || null;
      var effectUuid = item.effectUuid || null;

      if (item.kind === 'builtin') {
        effectSource = item.source;
      } else {
        var bust = '&_t=' + Date.now();
        if (item.mtlUrl) {
          var mr = await fetch(item.mtlUrl + bust, { cache: 'no-store' });
          if (mr.ok) mtlRaw = await mr.json();
        }
        if (item.effectUrl) {
          var er = await fetch(item.effectUrl + bust, { cache: 'no-store' });
          if (er.ok) effectSource = await er.text();
        } else if (item.builtinEffectId) {
          var bi = Compiler.BUILTIN_EFFECTS_24.find(function (b) { return b.id === item.builtinEffectId; });
          if (bi) effectSource = bi.source;
        }
      }

      if (!effectSource) {
        showToast('Could not resolve .effect source for ' + item.name);
        appendLog('error', 'Missing .effect source for ' + item.name);
        return;
      }

      state.activeItem = item;
      loadEffectAndMaterial({
        effectName: item.effectName || item.name,
        effectRelPath: effectRelPath,
        effectUuid: effectUuid,
        effectSource: effectSource,
        mtlName: item.kind === 'material' ? item.name : (item.mtlRelPath ? item.name : ''),
        mtlRelPath: mtlRelPath,
        mtlRaw: mtlRaw,
        preserveCamera: !!o.preserveCamera,
        preserveTime: !!o.preserveTime
      });

      els.shaderIconGrid.querySelectorAll('.shader-tile').forEach(function (el) {
        el.classList.toggle('active', el.dataset.shaderId === item.id);
      });
    } catch (err) {
      showToast('Load failed: ' + (err && err.message ? err.message : err));
      appendLog('error', 'Load failed (' + item.name + '): ' + (err && err.message ? err.message : err));
    }
  }

  function loadEffectAndMaterial(cfg) {
    state.effectName = cfg.effectName || 'Untitled';
    state.effectRelPath = cfg.effectRelPath || null;
    state.effectUuid = cfg.effectUuid || null;
    state.effectSource = cfg.effectSource || '';
    state.origEffectSource = state.effectSource;
    state.effectDirty = false;

    state.mtlName = cfg.mtlName || '';
    state.mtlRelPath = cfg.mtlRelPath || null;
    state.mtlRaw = cfg.mtlRaw || null;
    state.origMtlJson = cfg.mtlRaw ? (JSON.stringify(cfg.mtlRaw, null, 2) + '\n') : '';
    state.mtlDirty = false;
    state.pendingDiskChange = null;
    els.diskConflictBanner.classList.add('hidden');

    var parsed = Compiler.parseEffect(state.effectSource, { customChunks: state.customChunks });
    state.parsedEffect = parsed;
    state.techniqueIndex = 0;
    state.passIndex = 0;

    var parsedMtl = null;
    if (cfg.mtlRaw) {
      try {
        parsedMtl = Compiler.parseMaterial(cfg.mtlRaw);
        if (parsedMtl.techniqueIndex < parsed.techniques.length) {
          state.techniqueIndex = parsedMtl.techniqueIndex;
        }
      } catch (_) {}
    }

    initPassStateFromParsed(parsedMtl, !cfg.preserveTime);
    autoPickSuitableTexturesIfNeeded();
    var ok = compileActivePass();

    if (!cfg.preserveCamera) applyAutoQuadSize(true);
    else applyAutoQuadSize(false);

    els.emptyDropZone.classList.add('hidden');
    els.hudTopLeft.classList.remove('hidden');
    els.btnScreenshot.disabled = false;

    var displayTitle = state.mtlName ? (state.mtlName + '.mtl') : (state.effectName + '.effect');
    els.activeShaderTitle.textContent = displayTitle;
    els.activeShaderTitle.classList.remove('muted');

    renderTechniqueSelectors();
    renderInspectorAll();
    if (state.codeTab.startsWith('chunk:')) {
      switchCodeTab('effect');
    } else {
      syncCodeEditorView(true);
    }
    updateDirtyUI();

    // Update this shader's Large Icon thumbnail directly from the live render (Priority 0!)
    if (ok && state.activeItem) snapshotActiveToBakerTile();
    if (liveBridge) liveBridge.pushStateNow();
  }

  function initPassStateFromParsed(parsedMtl, resetTime) {
    var pass = getActivePass();
    state.defines = {};
    state.origDefines = {};
    state.values = {};
    state.origValues = {};
    state.colorModeOverride = {};
    state.timeBindings = {};

    if (resetTime) {
      state.time = 0;
      els.timeNumericInput.value = '0.00';
    }
    if (!pass) return;

    pass.defines.forEach(function (d) {
      var defVal = false;
      if (parsedMtl && Object.prototype.hasOwnProperty.call(parsedMtl.defines, d)) {
        defVal = !!parsedMtl.defines[d];
      } else if (d === 'USE_TEXTURE' && pass.flavor !== 'spine') {
        defVal = true;
      }
      state.defines[d] = defVal;
      state.origDefines[d] = defVal;
    });

    pass.properties.forEach(function (p) {
      if (p.isSampler) return;
      var v = cloneVal(p.defaultValue);
      if (parsedMtl && parsedMtl.props && parsedMtl.props[p.name] !== undefined && parsedMtl.props[p.name] !== null) {
        var mv = parsedMtl.props[p.name];
        if (typeof mv !== 'object' || Array.isArray(mv)) v = cloneVal(mv);
      }
      state.values[p.name] = v;
      state.origValues[p.name] = cloneVal(v);
      if (p.autoTimeHint) state.timeBindings[p.name] = { component: p.autoTimeHint.component };
    });

    if (els.chkSimAtlasUv.checked) syncAtlasUvRect();
    updateTimeBindStatusPill();
  }

  function autoPickSuitableTexturesIfNeeded() {
    var pass = getActivePass();
    if (!pass) return;

    var samplers = pass.samplers.length > 0 ? pass.samplers : ['texture'];
    els.activeSamplerSelect.innerHTML = samplers.map(function (s) {
      return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>';
    }).join('');
    state.activeSamplerTarget = samplers[0];

    if (!state.userPinnedMainImage) {
      if (pass.flavor === 'label') {
        bindBuiltinTexture('texture', 'text-label', false);
        els.quickTextBar.classList.remove('hidden');
      } else if (/ApexFlameSprite/i.test(state.effectName || '')) {
        bindBuiltinTexture('texture', 'flame-mask', false);
      } else if (pass.flavor === 'procedural') {
        bindBuiltinTexture('texture', 'white', false);
      } else {
        bindBuiltinTexture('texture', 'hero-emblem', false);
      }
    }

    samplers.forEach(function (s) {
      if (s === 'texture') return;
      if (!renderer.textures[s]) {
        if (/grad|lut|ramp|rainbow/i.test(s)) bindBuiltinTexture(s, 'rainbow-lut', false);
        else if (/noise|mask/i.test(s)) bindBuiltinTexture(s, 'noise', false);
        else bindBuiltinTexture(s, 'white', false);
      }
    });

    els.hudFlavorPill.textContent = pass.flavor.toUpperCase();
  }

  function compileActivePass() {
    var pass = getActivePass();
    var title = state.mtlName || state.effectName || 'Shader';
    if (!pass) {
      var errTxt = (state.parsedEffect && state.parsedEffect.yamlError) || 'No technique/pass found in .effect';
      els.compileBadge.className = 'version-badge err';
      els.compileBadge.textContent = 'NO PASS';
      els.compileBadge.classList.remove('hidden');
      els.errorBannerText.textContent = errTxt;
      els.errorBanner.classList.remove('hidden');
      els.codeCompileInfo.className = 'code-status err';
      els.codeCompileInfo.textContent = 'Parse error';
      appendLog('error', title + ': ' + errTxt, { tab: 'effect', line: 1 });
      return false;
    }

    var built = Compiler.buildPassShaders(pass, state.defines);
    var res = renderer.compileProgram(built.vert, built.frag, built.defineLineCount);

    if (res.ok) {
      els.compileBadge.className = 'version-badge ok';
      els.compileBadge.textContent = 'v2.4 · OK · ' + res.compileMs + 'ms';
      els.compileBadge.classList.remove('hidden');
      els.errorBanner.classList.add('hidden');
      els.codeCompileInfo.className = 'code-status ok';
      els.codeCompileInfo.textContent = 'OK (' + res.compileMs + 'ms)';
      appendLog('ok', title + ' compiled in ' + res.compileMs + 'ms (' + (res.activeUniforms || []).length + ' uniforms)');
    } else {
      els.compileBadge.className = 'version-badge err';
      els.compileBadge.textContent = 'COMPILE ERR';
      els.compileBadge.classList.remove('hidden');
      var errSummary = res.errors.map(function (e) {
        return '[' + e.stage.toUpperCase() + ']\n' + e.raw;
      }).join('\n\n');
      els.errorBannerText.textContent = errSummary;
      els.errorBanner.classList.remove('hidden');
      els.codeCompileInfo.className = 'code-status err';
      els.codeCompileInfo.textContent = res.errors.length + ' error(s)';

      res.errors.forEach(function (e) {
        var firstLine = (e.lines && e.lines[0] && e.lines[0].rawLine) ? e.lines[0].rawLine : 0;
        var jumpTab = (e.stage === 'vert' || e.stage === 'frag') ? e.stage : 'effect';
        appendLog('error', title + ' [' + e.stage.toUpperCase() + ']: ' + e.raw, firstLine > 0 ? { tab: jumpTab, line: firstLine } : null);
      });
    }

    if (state.codeTab === 'vert' || state.codeTab === 'frag') {
      syncCodeEditorView(true);
    } else if (codeEditor) {
      codeEditor.setErrorLines([]);
    }
    renderInfoTab();
    return res.ok;
  }

  // ===========================================================================
  // Right Material Inspector (Defines, Samplers, Uniforms, Info)
  // ===========================================================================
  function renderTechniqueSelectors() {
    if (!state.parsedEffect || !state.parsedEffect.techniques) {
      els.techPassSection.classList.add('hidden');
      return;
    }
    var techs = state.parsedEffect.techniques;
    var curTech = techs[state.techniqueIndex] || techs[0];
    var passes = curTech ? curTech.passes : [];
    if (techs.length <= 1 && passes.length <= 1) {
      els.techPassSection.classList.add('hidden');
      return;
    }
    els.techPassSection.classList.remove('hidden');
    els.techniqueSelect.innerHTML = techs.map(function (t, i) {
      return '<option value="' + i + '"' + (i === state.techniqueIndex ? ' selected' : '') + '>' + escapeHtml(t.name) + '</option>';
    }).join('');
    els.passSelect.innerHTML = passes.map(function (p, i) {
      return '<option value="' + i + '"' + (i === state.passIndex ? ' selected' : '') + '>' + escapeHtml(p.name) + '</option>';
    }).join('');
  }

  function renderInspectorAll() {
    renderDefinesInspector();
    renderSamplersInspector();
    renderUniformsInspector();
    renderInfoTab();
  }

  function renderDefinesInspector() {
    var pass = getActivePass();
    if (!pass || pass.defines.length === 0) {
      els.definesCountBadge.textContent = '0';
      els.definesGrid.innerHTML = '<div class="empty-hint" style="grid-column:span 2;padding:8px;">No #if defines</div>';
      return;
    }
    els.definesCountBadge.textContent = String(pass.defines.length);
    var frag = document.createDocumentFragment();
    pass.defines.forEach(function (d) {
      var checked = !!state.defines[d];
      var lbl = document.createElement('label');
      lbl.className = 'define-card' + (checked ? ' checked' : '');
      lbl.title = '#define ' + d + ' ' + (checked ? '1' : '0');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        state.defines[d] = cb.checked;
        lbl.classList.toggle('checked', cb.checked);
        compileActivePass();
        updateDirtyUI();
        if (state.codeTab === 'mtl') syncCodeEditorView(true);
      });
      var sp = document.createElement('span');
      sp.textContent = d;
      lbl.appendChild(cb);
      lbl.appendChild(sp);
      frag.appendChild(lbl);
    });
    els.definesGrid.innerHTML = '';
    els.definesGrid.appendChild(frag);
  }

  function renderSamplersInspector() {
    var pass = getActivePass();
    var samplers = (pass && pass.samplers.length > 0) ? pass.samplers : ['texture'];
    els.samplersCountBadge.textContent = String(samplers.length);

    var frag = document.createDocumentFragment();
    samplers.forEach(function (sName) {
      var entry = renderer.textures[sName];
      var card = document.createElement('div');
      card.className = 'sampler-card';

      var top = document.createElement('div');
      top.className = 'sampler-top';

      var thumb = document.createElement('div');
      thumb.className = 'sampler-thumb';
      if (entry && entry.source) {
        if (entry.source instanceof HTMLCanvasElement) {
          var copy = document.createElement('canvas');
          copy.width = 44; copy.height = 44;
          var ctx = copy.getContext('2d');
          var scale = Math.min(44 / entry.width, 44 / entry.height);
          var dw = entry.width * scale, dh = entry.height * scale;
          ctx.drawImage(entry.source, (44 - dw) / 2, (44 - dh) / 2, dw, dh);
          thumb.appendChild(copy);
        } else {
          var im = document.createElement('img');
          im.src = entry.source.src;
          thumb.appendChild(im);
        }
      }

      var meta = document.createElement('div');
      meta.className = 'sampler-meta';
      meta.innerHTML =
        '<div class="sampler-name">' + escapeHtml(sName) + '</div>' +
        '<div class="sampler-file">' + escapeHtml(entry ? (entry.label + ' (' + entry.width + '×' + entry.height + ')') : 'Unbound (white)') + '</div>';

      var pickBtn = document.createElement('button');
      pickBtn.type = 'button';
      pickBtn.className = 'btn btn-xs btn-accent-soft';
      pickBtn.textContent = 'Pick';
      pickBtn.addEventListener('click', function () {
        els.activeSamplerSelect.value = sName;
        state.activeSamplerTarget = sName;
        switchBottomTab('images');
        if (els.bottomDock.classList.contains('collapsed')) toggleBottomDock(true);
        highlightActiveTextureTile();
      });

      var upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'btn btn-xs';
      upBtn.textContent = '↑';
      upBtn.title = 'Upload image for ' + sName;
      upBtn.addEventListener('click', function () {
        state.activeSamplerTarget = sName;
        els.activeSamplerSelect.value = sName;
        els.imageFileInput.click();
      });

      top.appendChild(thumb);
      top.appendChild(meta);
      top.appendChild(pickBtn);
      top.appendChild(upBtn);

      var ctrls = document.createElement('div');
      ctrls.className = 'sampler-controls';

      var filterSel = document.createElement('select');
      filterSel.className = 'compact-select';
      filterSel.innerHTML = '<option value="linear">Linear</option><option value="nearest">Nearest</option>';
      filterSel.value = (entry && entry.filter) || 'linear';
      filterSel.addEventListener('change', function () { renderer.updateTextureParams(sName, { filter: filterSel.value }); });

      var wrapSel = document.createElement('select');
      wrapSel.className = 'compact-select';
      wrapSel.innerHTML = '<option value="clamp">Clamp</option><option value="repeat">Repeat</option><option value="mirror">Mirror</option>';
      wrapSel.value = (entry && entry.wrap) || 'clamp';
      wrapSel.addEventListener('change', function () { renderer.updateTextureParams(sName, { wrap: wrapSel.value }); });

      var flipLbl = document.createElement('label');
      flipLbl.className = 'checkbox-inline';
      flipLbl.innerHTML = '<input type="checkbox"' + (entry && entry.flipY ? ' checked' : '') + ' /><span>FlipY</span>';
      flipLbl.querySelector('input').addEventListener('change', function (e) { renderer.updateTextureParams(sName, { flipY: e.target.checked }); });

      var pmaLbl = document.createElement('label');
      pmaLbl.className = 'checkbox-inline';
      pmaLbl.innerHTML = '<input type="checkbox"' + (entry && entry.premultiply ? ' checked' : '') + ' /><span>PMA</span>';
      pmaLbl.querySelector('input').addEventListener('change', function (e) { renderer.updateTextureParams(sName, { premultiply: e.target.checked }); });

      ctrls.appendChild(filterSel);
      ctrls.appendChild(wrapSel);
      ctrls.appendChild(flipLbl);
      ctrls.appendChild(pmaLbl);

      card.appendChild(top);
      card.appendChild(ctrls);
      frag.appendChild(card);
    });

    els.samplersContainer.innerHTML = '';
    els.samplersContainer.appendChild(frag);
  }

  function guessSliderBounds(prop, compIndex, val) {
    if (prop.range && prop.range.length >= 2) {
      return { min: prop.range[0], max: prop.range[1], step: prop.range[2] || 0.01 };
    }
    var lbl = (prop.componentLabels && prop.componentLabels[compIndex]) || prop.name || '';
    if (/mode|style/i.test(lbl)) return { min: 0, max: 6, step: 1 };
    if (/alpha|intensity|strength|damage|flash|open|ratio|saturation|pad|threshold/i.test(lbl)) {
      return { min: 0, max: Math.max(2, Math.ceil(Math.abs(val) + 0.5)), step: 0.01 };
    }
    if (/speed|freq|scale|aspect/i.test(lbl)) {
      return { min: 0, max: Math.max(10, Math.ceil(Math.abs(val) * 2 + 2)), step: 0.05 };
    }
    if (/amp|size|thickness/i.test(lbl)) {
      var absV = Math.abs(val);
      if (absV > 1) return { min: 0, max: Math.max(20, Math.ceil(absV * 3)), step: 0.5 };
      return { min: 0, max: 0.25, step: 0.002 };
    }
    if (/width|height|base/i.test(lbl) && Math.abs(val) > 4) {
      return { min: 1, max: Math.max(512, Math.ceil(val * 3)), step: 1 };
    }
    var abs = Math.abs(val);
    if (abs <= 1.0 && val >= 0) return { min: 0, max: 1, step: 0.01 };
    if (abs <= 1.0 && val < 0) return { min: -1, max: 1, step: 0.01 };
    if (abs <= 10) return { min: val < 0 ? -10 : 0, max: 10, step: 0.05 };
    return { min: val < 0 ? -Math.ceil(abs * 2) : 0, max: Math.ceil(abs * 2), step: 0.5 };
  }

  function renderUniformsInspector() {
    var pass = getActivePass();
    if (!pass) {
      els.uniformsCountBadge.textContent = '0';
      els.uniformsContainer.innerHTML = '<div class="empty-hint">No properties</div>';
      return;
    }

    var props = pass.properties.filter(function (p) { return !p.isSampler; });
    els.uniformsCountBadge.textContent = String(props.length);
    if (props.length === 0) {
      els.uniformsContainer.innerHTML = '<div class="empty-hint">No custom uniform properties</div>';
      return;
    }

    var frag = document.createDocumentFragment();
    props.forEach(function (prop) {
      var curVal = state.values[prop.name];
      var origVal = state.origValues[prop.name];
      var isMod = !valuesEqual(curVal, origVal);
      var showAsColor = state.colorModeOverride[prop.name] !== undefined
        ? state.colorModeOverride[prop.name]
        : prop.isColor;

      var card = document.createElement('div');
      card.className = 'uniform-card' + (isMod ? ' modified' : '');
      card.dataset.propName = prop.name;

      var head = document.createElement('div');
      head.className = 'uniform-head';
      var titleWrap = document.createElement('div');
      titleWrap.className = 'uniform-title-wrap';
      titleWrap.innerHTML =
        '<span class="uniform-name" title="' + escapeHtml(prop.name) + '">' + escapeHtml(prop.displayName || prop.name) + '</span>' +
        '<span class="uniform-type">' + escapeHtml(prop.type) + '</span>';

      var headBtns = document.createElement('div');
      headBtns.className = 'uniform-head-btns';

      if (prop.type === 'vec4' || prop.type === 'vec3') {
        var modeBtn = document.createElement('button');
        modeBtn.type = 'button';
        modeBtn.className = 'btn btn-xs';
        modeBtn.textContent = showAsColor ? 'Vec' : 'Col';
        modeBtn.addEventListener('click', function () {
          state.colorModeOverride[prop.name] = !showAsColor;
          renderUniformsInspector();
        });
        headBtns.appendChild(modeBtn);
      }

      var resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'btn btn-xs';
      resetBtn.textContent = '↺';
      resetBtn.addEventListener('click', function () {
        state.values[prop.name] = cloneVal(state.origValues[prop.name]);
        renderUniformsInspector();
        updateDirtyUI();
        if (state.codeTab === 'mtl') syncCodeEditorView(true);
      });
      headBtns.appendChild(resetBtn);

      head.appendChild(titleWrap);
      head.appendChild(headBtns);
      card.appendChild(head);

      if (prop.comment) {
        var cmt = document.createElement('div');
        cmt.className = 'uniform-comment';
        cmt.textContent = prop.comment;
        card.appendChild(cmt);
      }

      if (showAsColor && Array.isArray(curVal)) {
        var colBody = document.createElement('div');
        colBody.className = 'color-prop-body';

        var swatchRow = document.createElement('div');
        swatchRow.className = 'color-swatch-row';

        var picker = document.createElement('input');
        picker.type = 'color';
        picker.value = rgb01ToHex(curVal[0], curVal[1], curVal[2]);

        var hexInp = document.createElement('input');
        hexInp.type = 'text';
        hexInp.className = 'hex-input';
        hexInp.value = picker.value.toUpperCase();

        var alphaRange = document.createElement('input');
        alphaRange.type = 'range';
        alphaRange.min = '0'; alphaRange.max = '1'; alphaRange.step = '0.01';
        alphaRange.value = String(curVal[3] !== undefined ? curVal[3] : 1);
        alphaRange.style.flex = '1';
        alphaRange.style.accentColor = 'var(--accent)';

        var rgbaGrid = document.createElement('div');
        rgbaGrid.className = 'rgba-mini-grid';
        var chanNames = prop.type === 'vec3' ? ['R', 'G', 'B'] : ['R', 'G', 'B', 'A'];
        var numInputs = [];

        function syncColorInputs() {
          var v = state.values[prop.name];
          picker.value = rgb01ToHex(v[0], v[1], v[2]);
          hexInp.value = picker.value.toUpperCase();
          if (v.length >= 4) alphaRange.value = String(v[3]);
          numInputs.forEach(function (inp, idx) {
            inp.value = String(Math.round((Number(v[idx]) || 0) * 1000) / 1000);
          });
          card.classList.toggle('modified', !valuesEqual(v, state.origValues[prop.name]));
          updateDirtyUI();
          if (state.codeTab === 'mtl') syncCodeEditorView(true);
        }

        picker.addEventListener('input', function () {
          var rgb = hexToRgb01(picker.value);
          state.values[prop.name][0] = rgb[0]; state.values[prop.name][1] = rgb[1]; state.values[prop.name][2] = rgb[2];
          syncColorInputs();
        });
        hexInp.addEventListener('change', function () {
          var rgb = hexToRgb01(hexInp.value);
          state.values[prop.name][0] = rgb[0]; state.values[prop.name][1] = rgb[1]; state.values[prop.name][2] = rgb[2];
          syncColorInputs();
        });
        alphaRange.addEventListener('input', function () {
          if (state.values[prop.name].length >= 4) {
            state.values[prop.name][3] = parseFloat(alphaRange.value);
            syncColorInputs();
          }
        });

        chanNames.forEach(function (cn, idx) {
          var l = document.createElement('label');
          l.textContent = cn;
          var ni = document.createElement('input');
          ni.type = 'number'; ni.step = '0.01';
          ni.value = String(Math.round((Number(curVal[idx]) || 0) * 1000) / 1000);
          ni.addEventListener('input', function () {
            var n = parseFloat(ni.value);
            if (!isNaN(n)) { state.values[prop.name][idx] = n; syncColorInputs(); }
          });
          l.appendChild(ni);
          rgbaGrid.appendChild(l);
          numInputs.push(ni);
        });

        swatchRow.appendChild(picker);
        swatchRow.appendChild(hexInp);
        if (prop.type === 'vec4') swatchRow.appendChild(alphaRange);
        colBody.appendChild(swatchRow);
        colBody.appendChild(rgbaGrid);
        card.appendChild(colBody);
      } else if (Array.isArray(curVal)) {
        var axis = ['x', 'y', 'z', 'w'];
        for (var ci = 0; ci < curVal.length; ci++) {
          (function (compIdx) {
            var val = Number(curVal[compIdx]) || 0;
            var bounds = guessSliderBounds(prop, compIdx, val);
            var labelText = (prop.componentLabels && prop.componentLabels[compIdx])
              ? (axis[compIdx] + '·' + prop.componentLabels[compIdx])
              : axis[compIdx];

            var row = document.createElement('div');
            row.className = 'prop-comp-row';

            var lbl = document.createElement('span');
            lbl.className = 'prop-comp-lbl';
            lbl.textContent = labelText;
            lbl.title = labelText;

            var slider = document.createElement('input');
            slider.type = 'range';
            slider.min = String(bounds.min); slider.max = String(bounds.max); slider.step = String(bounds.step);
            slider.value = String(val);

            var num = document.createElement('input');
            num.type = 'number'; num.step = String(bounds.step);
            num.value = String(Math.round(val * 10000) / 10000);

            var isTimeBound = state.timeBindings[prop.name] && state.timeBindings[prop.name].component === compIdx;
            var tBtn = document.createElement('button');
            tBtn.type = 'button';
            tBtn.className = 'time-bind-btn' + (isTimeBound ? ' active' : '');
            tBtn.textContent = '⏱';
            tBtn.title = isTimeBound ? 'Driving with live clock t' : 'Bind to live clock t';

            slider.addEventListener('input', function () {
              var n = parseFloat(slider.value);
              state.values[prop.name][compIdx] = n;
              num.value = String(Math.round(n * 10000) / 10000);
              card.classList.toggle('modified', !valuesEqual(state.values[prop.name], state.origValues[prop.name]));
              updateDirtyUI();
              if (state.codeTab === 'mtl') syncCodeEditorView(true);
            });
            num.addEventListener('input', function () {
              var n = parseFloat(num.value);
              if (isNaN(n)) return;
              state.values[prop.name][compIdx] = n;
              if (n < parseFloat(slider.min)) slider.min = String(n);
              if (n > parseFloat(slider.max)) slider.max = String(n);
              slider.value = String(n);
              card.classList.toggle('modified', !valuesEqual(state.values[prop.name], state.origValues[prop.name]));
              updateDirtyUI();
              if (state.codeTab === 'mtl') syncCodeEditorView(true);
            });
            tBtn.addEventListener('click', function () {
              if (state.timeBindings[prop.name] && state.timeBindings[prop.name].component === compIdx) delete state.timeBindings[prop.name];
              else state.timeBindings[prop.name] = { component: compIdx };
              updateTimeBindStatusPill();
              renderUniformsInspector();
            });

            row.appendChild(lbl); row.appendChild(slider); row.appendChild(num); row.appendChild(tBtn);
            card.appendChild(row);
          })(ci);
        }
      } else {
        var sval = Number(curVal) || 0;
        var sBounds = guessSliderBounds(prop, 0, sval);
        var sRow = document.createElement('div');
        sRow.className = 'prop-comp-row';

        var sLbl = document.createElement('span');
        sLbl.className = 'prop-comp-lbl';
        sLbl.textContent = 'value';

        var sSlider = document.createElement('input');
        sSlider.type = 'range';
        sSlider.min = String(sBounds.min); sSlider.max = String(sBounds.max); sSlider.step = String(sBounds.step);
        sSlider.value = String(sval);

        var sNum = document.createElement('input');
        sNum.type = 'number'; sNum.step = String(sBounds.step);
        sNum.value = String(Math.round(sval * 10000) / 10000);

        var sBound = state.timeBindings[prop.name] && state.timeBindings[prop.name].component === -1;
        var sTimeBtn = document.createElement('button');
        sTimeBtn.type = 'button';
        sTimeBtn.className = 'time-bind-btn' + (sBound ? ' active' : '');
        sTimeBtn.textContent = '⏱';

        sSlider.addEventListener('input', function () {
          var n = parseFloat(sSlider.value);
          state.values[prop.name] = n;
          sNum.value = String(Math.round(n * 10000) / 10000);
          card.classList.toggle('modified', !valuesEqual(n, state.origValues[prop.name]));
          updateDirtyUI();
          if (state.codeTab === 'mtl') syncCodeEditorView(true);
        });
        sNum.addEventListener('input', function () {
          var n = parseFloat(sNum.value);
          if (isNaN(n)) return;
          state.values[prop.name] = n;
          if (n < parseFloat(sSlider.min)) sSlider.min = String(n);
          if (n > parseFloat(sSlider.max)) sSlider.max = String(n);
          sSlider.value = String(n);
          card.classList.toggle('modified', !valuesEqual(n, state.origValues[prop.name]));
          updateDirtyUI();
          if (state.codeTab === 'mtl') syncCodeEditorView(true);
        });
        sTimeBtn.addEventListener('click', function () {
          if (state.timeBindings[prop.name] && state.timeBindings[prop.name].component === -1) delete state.timeBindings[prop.name];
          else state.timeBindings[prop.name] = { component: -1 };
          updateTimeBindStatusPill();
          renderUniformsInspector();
        });

        sRow.appendChild(sLbl); sRow.appendChild(sSlider); sRow.appendChild(sNum); sRow.appendChild(sTimeBtn);
        card.appendChild(sRow);
      }

      frag.appendChild(card);
    });

    els.uniformsContainer.innerHTML = '';
    els.uniformsContainer.appendChild(frag);
  }

  function updateTimeBindStatusPill() {
    var pass = getActivePass();
    var drivers = [];
    if (pass && pass.usesCcTime) drivers.push('cc_time.x');
    var axis = ['x', 'y', 'z', 'w'];
    Object.keys(state.timeBindings).forEach(function (k) {
      var c = state.timeBindings[k].component;
      drivers.push(c < 0 ? k : (k + '.' + axis[c]));
    });
    if (drivers.length > 0) {
      els.timeBindStatus.textContent = '⏱ ' + drivers.join(' + ');
      els.timeBindStatus.classList.remove('idle');
    } else {
      els.timeBindStatus.textContent = 'Static';
      els.timeBindStatus.classList.add('idle');
    }
  }

  function renderInfoTab() {
    var pass = getActivePass();
    if (!state.parsedEffect || !pass) {
      els.infoMetaGrid.innerHTML = '<div class="empty-hint" style="grid-column:span 2;">No shader loaded</div>';
      els.infoCommentsPre.textContent = '—';
      els.infoPipelineGrid.innerHTML = '';
      return;
    }

    var cards = [
      { k: 'Engine Dialect', v: state.parsedEffect.version || '2.4.x' },
      { k: 'Shader Flavor', v: pass.flavor.toUpperCase() },
      { k: 'Compile Time', v: renderer.lastCompile.ok ? (renderer.lastCompile.compileMs + ' ms (OK)') : 'ERROR' },
      { k: 'Active Uniforms', v: String((renderer.lastCompile.activeUniforms || []).length) },
      { k: 'Effect Path', v: state.effectRelPath || '(local / built-in)', full: true },
      { k: 'Material Path', v: state.mtlRelPath || '(none)', full: true }
    ];
    if (state.effectUuid) cards.push({ k: 'Effect UUID', v: state.effectUuid, full: true });

    els.infoMetaGrid.innerHTML = cards.map(function (c) {
      return '<div class="meta-card' + (c.full ? ' full' : '') + '">' +
        '<div class="meta-k">' + escapeHtml(c.k) + '</div>' +
        '<div class="meta-v" title="' + escapeHtml(c.v) + '">' + escapeHtml(c.v) + '</div>' +
      '</div>';
    }).join('');

    els.infoCommentsPre.textContent = (state.parsedEffect.headerComments && state.parsedEffect.headerComments.length)
      ? state.parsedEffect.headerComments.join('\n')
      : 'No header comments.';

    var pipeCards = [
      { k: 'Blend', v: pass.blendState.blend ? (pass.blendState.blendSrc + ' / ' + pass.blendState.blendDst) : 'disabled' },
      { k: 'Cull Mode', v: pass.rasterizerState.cullMode },
      { k: 'Depth Test', v: pass.depthStencilState.depthTest ? 'true' : 'false' },
      { k: 'Depth Write', v: pass.depthStencilState.depthWrite ? 'true' : 'false' },
      { k: 'Vert Entry', v: pass.vertName },
      { k: 'Frag Entry', v: pass.fragName }
    ];
    els.infoPipelineGrid.innerHTML = pipeCards.map(function (c) {
      return '<div class="meta-card"><div class="meta-k">' + escapeHtml(c.k) + '</div><div class="meta-v">' + escapeHtml(c.v) + '</div></div>';
    }).join('');
  }

  // ===========================================================================
  // Render Loop
  // ===========================================================================
  function computeFrameValues() {
    var out = {};
    var keys = Object.keys(state.values);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = state.values[k];
      var bind = state.timeBindings[k];
      if (!bind) {
        out[k] = v;
      } else if (Array.isArray(v)) {
        var copy = v.slice();
        if (bind.component >= 0 && bind.component < copy.length) copy[bind.component] = state.time;
        out[k] = copy;
      } else {
        out[k] = state.time;
      }
    }
    return out;
  }

  function renderFrameNow(dt) {
    renderer.render({
      pass: getActivePass(),
      time: state.time,
      dt: dt || 0.016,
      frameCount: state.frameCount,
      values: computeFrameValues()
    });
  }

  function tick(ts) {
    if (!state.lastRafTs) state.lastRafTs = ts;
    var rawDt = Math.min(0.1, Math.max(0.001, (ts - state.lastRafTs) / 1000));
    state.lastRafTs = ts;

    if (state.playing) {
      state.time += rawDt * state.speed;
      if (document.activeElement !== els.timeNumericInput) {
        els.timeNumericInput.value = state.time.toFixed(2);
      }
    }
    state.frameCount++;
    renderFrameNow(rawDt * state.speed);

    state.fpsSamples.push(1 / rawDt);
    if (state.fpsSamples.length > 20) state.fpsSamples.shift();
    if (state.frameCount % 12 === 0) {
      var avg = state.fpsSamples.reduce(function (a, b) { return a + b; }, 0) / state.fpsSamples.length;
      els.hudFps.textContent = Math.round(avg) + ' fps';
    }

    requestAnimationFrame(tick);
  }

  // ===========================================================================
  // Layout Toggles, Bottom Tabs, Modals, Save & File Drop
  // ===========================================================================
  function setViewMode(mode) {
    state.viewMode = mode === 'split' ? 'split' : 'preview';
    els.btnModePreview.classList.toggle('active', state.viewMode === 'preview');
    els.btnModeSplit.classList.toggle('active', state.viewMode === 'split');
    renderer.splitEnabled = (state.viewMode === 'split');
    els.splitCurtainOverlay.classList.toggle('hidden', state.viewMode !== 'split');
  }

  function toggleCodeDock(force) {
    var open = force !== undefined ? force : els.codeDock.classList.contains('collapsed');
    els.codeDock.classList.toggle('collapsed', !open);
    els.leftResizer.classList.toggle('hidden', !open);
    els.btnToggleCodeDock.classList.toggle('active', open);
  }

  function toggleRightSidebar(force) {
    var open = force !== undefined ? force : els.rightSidebar.classList.contains('collapsed');
    els.rightSidebar.classList.toggle('collapsed', !open);
    els.rightResizer.classList.toggle('hidden', !open);
    els.btnToggleInspector.classList.toggle('active', open);
  }

  function toggleBottomDock(force) {
    var open = force !== undefined ? force : els.bottomDock.classList.contains('collapsed');
    els.bottomDock.classList.toggle('collapsed', !open);
    els.bottomResizer.classList.toggle('hidden', !open);
    els.btnToggleBottomDock.classList.toggle('active', open);
  }

  function switchBottomTab(tab) {
    state.bottomTab = tab;
    [els.bottomTabShaders, els.bottomTabImages, els.bottomTabLog].forEach(function (b) {
      b.classList.toggle('active', b.dataset.btab === tab);
    });
    els.bottomToolsShaders.classList.toggle('active', tab === 'shaders');
    els.bottomToolsImages.classList.toggle('active', tab === 'images');
    els.bottomToolsLog.classList.toggle('active', tab === 'log');

    els.bottomPanelShaders.classList.toggle('active', tab === 'shaders');
    els.bottomPanelImages.classList.toggle('active', tab === 'images');
    els.bottomPanelLog.classList.toggle('active', tab === 'log');

    if (tab === 'log') {
      state.errorLogCount = 0;
      updateLogBadge();
    }
  }

  function setBackground(bg) {
    state.bgMode = bg;
    els.viewportContainer.className = 'viewport-container';
    els.viewportContainer.style.background = '';
    if (bg === 'custom') els.viewportContainer.style.background = state.customBgHex;
    else els.viewportContainer.classList.add('bg-' + bg);
    document.querySelectorAll('.swatch').forEach(function (sw) {
      sw.classList.toggle('active', sw.dataset.bg === bg);
    });
  }

  function updateZoomHud() {
    els.hudZoom.textContent = Math.round(renderer.camera.zoom * 100) + '%';
  }

  function syncAtlasUvRect() {
    if (!els.chkSimAtlasUv.checked) {
      renderer.setUvRect([0, 0, 1, 1]);
      if (state.values.u_uvRect) { state.values.u_uvRect = [0, 0, 1, 1]; renderUniformsInspector(); }
      return;
    }
    var u = Math.max(0, Math.min(0.95, parseFloat(els.uvRectU.value) || 0));
    var v = Math.max(0, Math.min(0.95, parseFloat(els.uvRectV.value) || 0));
    var w = Math.max(0.05, Math.min(1 - u, parseFloat(els.uvRectW.value) || 1));
    var h = Math.max(0.05, Math.min(1 - v, parseFloat(els.uvRectH.value) || 1));
    renderer.setUvRect([u, v, w, h]);
    if (state.values.u_uvRect) { state.values.u_uvRect = [u, v, w, h]; renderUniformsInspector(); }
  }

  function downloadTextFile(filename, content) {
    var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function openSaveModal() {
    if (!state.parsedEffect) return;
    var items = [];
    if (state.mtlRelPath) items.push({ path: state.mtlRelPath, dirty: state.mtlDirty });
    if (state.effectRelPath) items.push({ path: state.effectRelPath, dirty: state.effectDirty });
    els.saveModalSummary.textContent = state.serverAvailable
      ? 'Save changes back to workspace disk (atomic write with automatic .bak backup), or download files.'
      : 'Running standalone without server — download modified .mtl or .effect files below.';
    els.saveTargetsList.innerHTML = items.length > 0
      ? items.map(function (it) {
          return '<div class="save-target-item"><span>' + escapeHtml(it.path) + '</span>' +
            '<span class="kind-tag ' + (it.dirty ? 'label' : 'fx') + '">' + (it.dirty ? 'MODIFIED' : 'UNCHANGED') + '</span></div>';
        }).join('')
      : '<div class="empty-hint">Loaded from local/built-in source. Use Download buttons below.</div>';
    els.btnSaveToDisk.disabled = !state.serverAvailable || (!state.mtlRelPath && !state.effectRelPath);
    els.saveModal.classList.remove('hidden');
  }

  async function saveChangesToDisk() {
    var saved = [];
    try {
      if (state.mtlRelPath && (state.mtlDirty || !state.effectDirty)) {
        var mtlStr = serializeCurrentMaterial();
        var r1 = await fetch('/api/save-asset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ relPath: state.mtlRelPath, content: mtlStr, clientId: liveBridge ? liveBridge.getClientId() : null })
        });
        var j1 = await r1.json();
        if (!r1.ok) throw new Error(j1.error || 'Failed saving .mtl');
        state.origMtlJson = mtlStr;
        state.origDefines = Object.assign({}, state.defines);
        Object.keys(state.values).forEach(function (k) { state.origValues[k] = cloneVal(state.values[k]); });
        state.mtlDirty = false;
        saved.push(state.mtlRelPath);
      }
      if (state.effectRelPath && state.effectDirty) {
        var r2 = await fetch('/api/save-asset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ relPath: state.effectRelPath, content: state.effectSource, clientId: liveBridge ? liveBridge.getClientId() : null })
        });
        var j2 = await r2.json();
        if (!r2.ok) throw new Error(j2.error || 'Failed saving .effect');
        state.origEffectSource = state.effectSource;
        state.effectDirty = false;
        saved.push(state.effectRelPath);
      }
      els.saveModal.classList.add('hidden');
      renderUniformsInspector();
      updateDirtyUI();
      showToast('Saved (.bak): ' + saved.map(function (p) { return p.split('/').pop(); }).join(', '));
      appendLog('ok', 'Saved to disk (with .bak backup): ' + saved.join(', '));
    } catch (err) {
      showToast('Save error: ' + err.message, 3500);
      appendLog('error', 'Save failed: ' + err.message);
    }
  }

  async function handleDroppedOrSelectedFiles(fileList) {
    var files = Array.from(fileList || []);
    if (files.length === 0) return;

    var effectFile = null, mtlFile = null, imageFiles = [], chunkFiles = [];
    files.forEach(function (f) {
      var lower = (f.name || '').toLowerCase();
      if (lower.endsWith('.effect')) effectFile = f;
      else if (lower.endsWith('.mtl')) mtlFile = f;
      else if (/\.(png|webp|jpg|jpeg)$/.test(lower)) imageFiles.push(f);
      else if (/\.(inc|chunk)$/.test(lower)) chunkFiles.push(f);
    });

    for (var ci = 0; ci < chunkFiles.length; ci++) {
      var cf = chunkFiles[ci];
      var text = await cf.text();
      var stem = cf.name.replace(/\.(inc|chunk)$/i, '');
      state.customChunks[stem] = text;
      state.customChunks[cf.name] = text;
    }

    if (effectFile || mtlFile) {
      var effSrc = effectFile ? await effectFile.text() : state.effectSource;
      var mtlObj = null;
      if (mtlFile) {
        try { mtlObj = JSON.parse(await mtlFile.text()); } catch (_) { showToast('Invalid .mtl JSON'); }
      }
      if (!effSrc && mtlObj && mtlObj._effectAsset && mtlObj._effectAsset.__uuid__) {
        var bi = Compiler.BUILTIN_UUID_MAP[mtlObj._effectAsset.__uuid__];
        if (bi) effSrc = bi.source;
      }
      if (effSrc) {
        state.activeItem = null;
        loadEffectAndMaterial({
          effectName: effectFile ? effectFile.name.replace(/\.effect$/i, '') : state.effectName,
          effectRelPath: null,
          effectSource: effSrc,
          mtlName: mtlFile ? mtlFile.name.replace(/\.mtl$/i, '') : '',
          mtlRelPath: null,
          mtlRaw: mtlObj
        });
        showToast('Loaded local ' + (effectFile ? effectFile.name : mtlFile.name));
      }
    }

    if (imageFiles.length > 0) {
      var target = els.activeSamplerSelect.value || 'texture';
      await bindImageFile(target, imageFiles[0]);
      if (!state.parsedEffect) {
        var b0 = Compiler.BUILTIN_EFFECTS_24[0];
        loadCatalogItem({ id: b0.id, kind: 'builtin', name: b0.name, source: b0.source, effectUuid: b0.uuid });
      }
    }
  }

  // ===========================================================================
  // Viewport, Resizers & Live Bridge
  // ===========================================================================
  function initViewportInteractions() {
    var dragging = false, lastX = 0, lastY = 0;

    els.glCanvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.button !== 1) return;
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      els.glCanvas.setPointerCapture(e.pointerId);
    });
    els.glCanvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      renderer.camera.x -= dx / renderer.camera.zoom;
      renderer.camera.y += dy / renderer.camera.zoom;
    });
    els.glCanvas.addEventListener('pointerup', function (e) {
      dragging = false;
      try { els.glCanvas.releasePointerCapture(e.pointerId); } catch (_) {}
    });
    els.glCanvas.addEventListener('dblclick', function () {
      renderer.fitCamera(0.76);
      updateZoomHud();
    });
    els.glCanvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rect = els.glCanvas.getBoundingClientRect();
      var mx = e.clientX - rect.left - rect.width * 0.5;
      var my = rect.height * 0.5 - (e.clientY - rect.top);
      var wxBefore = renderer.camera.x + mx / renderer.camera.zoom;
      var wyBefore = renderer.camera.y + my / renderer.camera.zoom;
      var factor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
      renderer.camera.zoom = Math.max(0.08, Math.min(24, renderer.camera.zoom * factor));
      renderer.camera.x = wxBefore - mx / renderer.camera.zoom;
      renderer.camera.y = wyBefore - my / renderer.camera.zoom;
      updateZoomHud();
    }, { passive: false });

    var splitDragging = false;
    els.splitLine.addEventListener('pointerdown', function (e) {
      e.stopPropagation(); splitDragging = true;
      els.splitLine.setPointerCapture(e.pointerId);
    });
    window.addEventListener('pointermove', function (e) {
      if (!splitDragging) return;
      var rect = els.viewportContainer.getBoundingClientRect();
      var ratio = Math.max(0.04, Math.min(0.96, (e.clientX - rect.left) / Math.max(1, rect.width)));
      renderer.splitRatio = ratio;
      els.splitLine.style.left = (ratio * 100).toFixed(2) + '%';
    });
    window.addEventListener('pointerup', function () { splitDragging = false; });
  }

  function initResizers() {
    function bindH(resizerEl, targetEl, invert, minW, maxW) {
      var active = false, startX = 0, startW = 0;
      resizerEl.addEventListener('pointerdown', function (e) {
        active = true; startX = e.clientX; startW = targetEl.getBoundingClientRect().width;
        resizerEl.classList.add('dragging');
        resizerEl.setPointerCapture(e.pointerId);
      });
      resizerEl.addEventListener('pointermove', function (e) {
        if (!active) return;
        var dx = e.clientX - startX;
        targetEl.style.width = Math.max(minW, Math.min(maxW, startW + (invert ? -dx : dx))) + 'px';
      });
      resizerEl.addEventListener('pointerup', function () { active = false; resizerEl.classList.remove('dragging'); });
    }

    bindH(els.leftResizer, els.codeDock, false, 240, Math.round(window.innerWidth * 0.62));
    bindH(els.rightResizer, els.rightSidebar, true, 230, 500);

    var vActive = false, vStartY = 0, vStartH = 0;
    els.bottomResizer.addEventListener('pointerdown', function (e) {
      vActive = true; vStartY = e.clientY; vStartH = els.bottomDock.getBoundingClientRect().height;
      els.bottomResizer.classList.add('dragging');
      els.bottomResizer.setPointerCapture(e.pointerId);
    });
    els.bottomResizer.addEventListener('pointermove', function (e) {
      if (!vActive) return;
      var dy = vStartY - e.clientY;
      els.bottomDock.style.height = Math.max(132, Math.min(window.innerHeight * 0.62, vStartH + dy)) + 'px';
    });
    els.bottomResizer.addEventListener('pointerup', function () {
      vActive = false; els.bottomResizer.classList.remove('dragging');
    });
  }

  function initLiveBridge() {
    liveBridge = LiveBridgeLib.create({
      onServerDetected: function (info) {
        els.btnMcpStatus.classList.remove('hidden');
        var eps = info.endpoints || {};
        els.mcpEndpointsBox.innerHTML =
          '<div class="mcp-ep-row"><span>Web UI</span><code>' + escapeHtml(eps.webUi) + '</code></div>' +
          '<div class="mcp-ep-row"><span>MCP Streamable HTTP</span><code>' + escapeHtml(eps.mcpHttp) + '</code></div>' +
          '<div class="mcp-ep-row"><span>MCP Legacy SSE</span><code>' + escapeHtml(eps.mcpSse) + '</code></div>';
        els.mcpConfigSnippet.textContent = JSON.stringify({ mcpServers: { 'shader-preview': { serverUrl: eps.mcpHttp } } }, null, 2);
      },
      onConnectionChange: function (isLive, winTag) {
        els.mcpStatusDot.className = 'mcp-dot ' + (isLive ? 'live' : 'warn');
        els.mcpStatusText.textContent = isLive ? ('Live · ' + winTag) : 'Reconnecting…';
      },
      onMcpActivity: function () {
        els.btnMcpStatus.classList.add('mcp-pulse');
        setTimeout(function () { els.btnMcpStatus.classList.remove('mcp-pulse'); }, 800);
      },
      getSessionState: function () {
        var pass = getActivePass();
        return {
          watchedFiles: getWatchedFilesList(),
          state: {
            shaderName: state.mtlName || state.effectName || null,
            effectRelPath: state.effectRelPath,
            mtlRelPath: state.mtlRelPath,
            flavor: pass ? pass.flavor : null,
            compileOk: renderer.lastCompile.ok,
            compileMs: renderer.lastCompile.compileMs,
            errors: renderer.lastCompile.errors,
            viewMode: state.viewMode,
            playing: state.playing,
            time: Math.round(state.time * 1000) / 1000,
            quadSize: [renderer.quadWidth, renderer.quadHeight],
            defines: state.defines,
            values: state.values,
            dirtyCount: countDirtyChanges()
          }
        };
      },
      onDiskFileChanged: function (evt, autoReload) {
        var watched = getWatchedFilesList();
        if (watched.indexOf(evt.relPath) === -1) return;

        if (evt.kind === 'image' && evt.relPath === state.activeImageRelPath) {
          bindImageUrl('texture', '/workspace-file?path=' + encodeURIComponent(evt.relPath), evt.relPath.split('/').pop(), evt.relPath, false)
            .then(function () {
              showToast('Reloaded texture: ' + evt.relPath.split('/').pop());
              appendLog('info', 'Hot-reloaded image: ' + evt.relPath);
            });
          return;
        }

        var dirty = countDirtyChanges();
        if (dirty === 0 && autoReload && state.activeItem) {
          loadCatalogItem(state.activeItem, { preserveCamera: true, preserveTime: true }).then(function () {
            showToast('Hot-reloaded ' + evt.relPath.split('/').pop());
            appendLog('info', 'Hot-reloaded from disk: ' + evt.relPath);
          });
        } else if (dirty > 0) {
          state.pendingDiskChange = evt;
          els.diskConflictMsg.textContent = evt.relPath.split('/').pop() + ' changed on disk while you have ' + dirty + ' unsaved edit(s).';
          els.diskConflictBanner.classList.remove('hidden');
          appendLog('warn', 'Disk conflict: ' + evt.relPath + ' modified externally with ' + dirty + ' unsaved edits.');
        }
      },
      onCommand: async function (action, payload) {
        if (action === 'control_viewer') {
          if (payload.loadShader) {
            var needle = String(payload.loadShader).toLowerCase();
            var match = state.workspaceShaders.find(function (it) {
              return it.relPath.toLowerCase() === needle || it.id.toLowerCase() === needle || it.name.toLowerCase() === needle;
            });
            if (!match) {
              var bi = Compiler.BUILTIN_EFFECTS_24.find(function (b) { return b.id.toLowerCase() === needle || b.name.toLowerCase() === needle; });
              if (bi) match = { id: bi.id, kind: 'builtin', name: bi.name, source: bi.source, effectUuid: bi.uuid };
            }
            if (!match) throw new Error('Shader not found: ' + payload.loadShader);
            await loadCatalogItem(match);
          }
          if (payload.imagePath) {
            await bindImageUrl(payload.samplerName || 'texture', '/workspace-file?path=' + encodeURIComponent(payload.imagePath), payload.imagePath.split('/').pop(), payload.imagePath, true);
          }
          if (payload.builtinTexture) bindBuiltinTexture(payload.samplerName || 'texture', payload.builtinTexture, true);
          if (payload.defines && typeof payload.defines === 'object') {
            Object.keys(payload.defines).forEach(function (k) { state.defines[k] = !!payload.defines[k]; });
            compileActivePass();
          }
          if (payload.uniforms && typeof payload.uniforms === 'object') {
            Object.keys(payload.uniforms).forEach(function (k) { state.values[k] = cloneVal(payload.uniforms[k]); });
          }
          if (Array.isArray(payload.quadSize) && payload.quadSize.length === 2) {
            state.quadSizeMode = 'custom'; els.quadSizeMode.value = 'custom';
            renderer.setQuadSize(payload.quadSize[0], payload.quadSize[1]);
            renderer.fitCamera(0.76); updateZoomHud();
          }
          if (payload.bg) setBackground(payload.bg);
          if (payload.viewMode) setViewMode(payload.viewMode);
          if (typeof payload.playing === 'boolean') {
            state.playing = payload.playing;
            els.btnPlayPause.textContent = state.playing ? '❚❚' : '▶';
          }
          if (typeof payload.time === 'number') {
            state.time = payload.time;
            els.timeNumericInput.value = state.time.toFixed(2);
          }
          renderInspectorAll();
          updateDirtyUI();
          renderFrameNow(0.016);
          return { ok: true, compileOk: renderer.lastCompile.ok, shader: state.mtlName || state.effectName };
        }
        if (action === 'get_user_changes') {
          return {
            mtlRelPath: state.mtlRelPath, effectRelPath: state.effectRelPath,
            mtlDirty: state.mtlDirty, effectDirty: state.effectDirty, dirtyCount: countDirtyChanges(),
            defines: state.defines, values: state.values,
            serializedMtl: payload.includePayload ? serializeCurrentMaterial() : undefined,
            effectSource: payload.includePayload ? state.effectSource : undefined
          };
        }
        if (action === 'mark_saved') {
          state.origEffectSource = state.effectSource;
          state.origDefines = Object.assign({}, state.defines);
          Object.keys(state.values).forEach(function (k) { state.origValues[k] = cloneVal(state.values[k]); });
          state.effectDirty = false; state.mtlDirty = false;
          renderUniformsInspector(); updateDirtyUI();
          showToast('Saved via MCP');
          return { ok: true };
        }
        if (action === 'capture_viewport') {
          if (typeof payload.time === 'number') { state.time = payload.time; els.timeNumericInput.value = state.time.toFixed(2); }
          renderFrameNow(0.016);
          var bgMap = { checker: '#1c2029', dark: '#14161c', gray: '#3a4052', black: '#000000', white: '#eef2f7', sky: '#4ea5e8', green: '#00b140', custom: state.customBgHex };
          var dataUrl = renderer.capturePngDataUrl(payload.bg || bgMap[state.bgMode] || '#14161c');
          return { dataUrl: dataUrl, width: renderer.canvas.width, height: renderer.canvas.height, shader: state.mtlName || state.effectName };
        }
        throw new Error('Unknown command action: ' + action);
      }
    });
    liveBridge.start();
  }

  // ===========================================================================
  // Event Wiring
  // ===========================================================================
  function wireEvents() {
    els.btnToggleCodeDock.addEventListener('click', function () { toggleCodeDock(); });
    els.btnToggleBottomDock.addEventListener('click', function () { toggleBottomDock(); });
    els.btnToggleInspector.addEventListener('click', function () { toggleRightSidebar(); });

    els.btnModePreview.addEventListener('click', function () { setViewMode('preview'); });
    els.btnModeSplit.addEventListener('click', function () { setViewMode('split'); });

    // Left Code Panel controls
    document.querySelectorAll('.code-tab').forEach(function (tb) {
      tb.addEventListener('click', function () { switchCodeTab(tb.dataset.codetab); });
    });
    els.editorThemeSelect.addEventListener('change', function () {
      if (codeEditor) codeEditor.setTheme(els.editorThemeSelect.value);
    });
    els.btnApplyCode.addEventListener('click', applyCodeEditorChanges);
    els.btnRevertCode.addEventListener('click', function () {
      if (!codeEditor) return;
      if (state.codeTab === 'effect') { codeEditor.setValue(state.origEffectSource, true); applyCodeEditorChanges(); }
      else if (state.codeTab === 'mtl' && state.origMtlJson) { codeEditor.setValue(state.origMtlJson, true); applyCodeEditorChanges(); }
    });
    els.btnCopyCode.addEventListener('click', function () {
      if (!codeEditor) return;
      navigator.clipboard.writeText(codeEditor.getValue() || '').then(function () {
        showToast('Copied ' + state.codeTab.toUpperCase() + ' to clipboard');
      }).catch(function () {});
    });
    if (els.btnToggleWrap) {
      els.btnToggleWrap.addEventListener('click', function () {
        if (!codeEditor) return;
        var next = codeEditor.toggleWrap();
        showToast('Wrap line mode: ' + (next ? 'ON' : 'OFF'), 1600);
        codeEditor.focus();
      });
    }
    if (els.btnToggleVim) {
      els.btnToggleVim.addEventListener('click', function () {
        if (!codeEditor) return;
        var next = codeEditor.toggleVim();
        showToast('Vim mode: ' + (next ? 'ON (Normal)' : 'OFF (Standard)'), 1800);
        codeEditor.focus();
      });
    }

    // Bottom Dock Tabs & Toolbars
    [els.bottomTabShaders, els.bottomTabImages, els.bottomTabLog].forEach(function (b) {
      b.addEventListener('click', function () { switchBottomTab(b.dataset.btab); });
    });
    els.btnRefreshWorkspace.addEventListener('click', function () {
      scanWorkspace().then(function () { showToast('Workspace rescanned'); });
    });
    els.shaderSearch.addEventListener('input', renderShaderIconGrid);
    els.shaderFilterPills.addEventListener('click', function (e) {
      var btn = e.target.closest('.pill-btn');
      if (!btn) return;
      state.shaderFilter = btn.dataset.filter;
      els.shaderFilterPills.querySelectorAll('.pill-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      renderShaderIconGrid();
    });
    els.shaderIconSize.addEventListener('change', function () {
      els.shaderIconGrid.className = 'shader-icon-grid size-' + els.shaderIconSize.value;
    });
    els.btnToggleBakePause.addEventListener('click', function () {
      if (!baker) return;
      userManuallyPausedBake = !userManuallyPausedBake;
      baker.setPaused(userManuallyPausedBake);
      els.btnToggleBakePause.textContent = userManuallyPausedBake ? 'Resume Bake' : 'Pause Bake';
    });
    els.btnRebakeAll.addEventListener('click', function () {
      if (!baker) return;
      userManuallyPausedBake = false;
      els.btnToggleBakePause.textContent = 'Pause Bake';
      baker.setPaused(false);
      baker.rebakeAll();
      renderShaderIconGrid();
      showToast('Re-baking all shader previews in background queue');
    });

    // Bottom Images controls
    els.activeSamplerSelect.addEventListener('change', function () {
      state.activeSamplerTarget = els.activeSamplerSelect.value || 'texture';
      highlightActiveTextureTile();
    });
    els.btnUploadImage.addEventListener('click', function () { els.imageFileInput.click(); });
    els.imageFileInput.addEventListener('change', function () {
      if (els.imageFileInput.files && els.imageFileInput.files[0]) {
        bindImageFile(els.activeSamplerSelect.value || 'texture', els.imageFileInput.files[0]);
        els.imageFileInput.value = '';
      }
    });
    els.imageSearch.addEventListener('input', function () { state.imagePageLimit = 72; renderWorkspaceImages(); });
    els.imageFolderFilter.addEventListener('change', function () { state.imagePageLimit = 72; renderWorkspaceImages(); });
    els.btnLoadMoreImages.addEventListener('click', function () { state.imagePageLimit += 72; renderWorkspaceImages(); });
    els.quickTextInput.addEventListener('input', function () {
      els.dynTextString.value = els.quickTextInput.value;
      updateDynamicTextTexture(false);
    });

    // Bottom Log controls
    els.logFilterPills.addEventListener('click', function (e) {
      var b = e.target.closest('.pill-btn');
      if (!b) return;
      state.logFilter = b.dataset.logfilter;
      els.logFilterPills.querySelectorAll('.pill-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
      renderLogPanel();
    });
    els.btnClearLog.addEventListener('click', function () {
      state.logs = []; state.errorLogCount = 0;
      updateLogBadge(); renderLogPanel();
    });
    els.btnOpenErrorLog.addEventListener('click', function () {
      if (els.bottomDock.classList.contains('collapsed')) toggleBottomDock(true);
      switchBottomTab('log');
    });

    // Open files / empty state
    els.btnOpenFiles.addEventListener('click', function () { els.fileInput.click(); });
    els.btnEmptyOpen.addEventListener('click', function () { els.fileInput.click(); });
    els.btnEmptySample.addEventListener('click', function () {
      var b0 = Compiler.BUILTIN_EFFECTS_24[0];
      loadCatalogItem({ id: b0.id, kind: 'builtin', name: b0.name, source: b0.source, effectUuid: b0.uuid });
    });
    els.fileInput.addEventListener('change', function () {
      handleDroppedOrSelectedFiles(els.fileInput.files);
      els.fileInput.value = '';
    });

    // HUD controls
    els.btnHudSwapImage.addEventListener('click', function () {
      if (els.bottomDock.classList.contains('collapsed')) toggleBottomDock(true);
      switchBottomTab('images');
    });
    document.querySelectorAll('.swatch').forEach(function (sw) {
      sw.addEventListener('click', function () { setBackground(sw.dataset.bg); });
    });
    els.customBgColor.addEventListener('input', function () { state.customBgHex = els.customBgColor.value; setBackground('custom'); });
    els.btnToggleBounds.addEventListener('click', function () {
      renderer.showQuadBounds = !renderer.showQuadBounds;
      els.btnToggleBounds.classList.toggle('active', renderer.showQuadBounds);
    });
    els.btnZoom100.addEventListener('click', function () { renderer.camera.zoom = 1.0; renderer.camera.x = 0; renderer.camera.y = 0; updateZoomHud(); });
    els.btnZoomFit.addEventListener('click', function () { renderer.fitCamera(0.76); updateZoomHud(); });

    // Transport controls
    els.btnPlayPause.addEventListener('click', function () {
      state.playing = !state.playing;
      els.btnPlayPause.textContent = state.playing ? '❚❚' : '▶';
    });
    els.btnResetTime.addEventListener('click', function () { state.time = 0; els.timeNumericInput.value = '0.00'; });
    els.btnStepBack.addEventListener('click', function () {
      state.playing = false; els.btnPlayPause.textContent = '▶';
      state.time = Math.max(0, state.time - 1 / 60); els.timeNumericInput.value = state.time.toFixed(2);
    });
    els.btnStepFwd.addEventListener('click', function () {
      state.playing = false; els.btnPlayPause.textContent = '▶';
      state.time += 1 / 60; els.timeNumericInput.value = state.time.toFixed(2);
    });
    els.timeNumericInput.addEventListener('input', function () {
      var v = parseFloat(els.timeNumericInput.value);
      if (!isNaN(v)) state.time = v;
    });
    els.speedPills.addEventListener('click', function (e) {
      var b = e.target.closest('.speed-btn');
      if (!b) return;
      state.speed = parseFloat(b.dataset.speed) || 1;
      els.speedPills.querySelectorAll('.speed-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
    });

    // Right sidebar tabs
    document.querySelectorAll('.sidebar-tab').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        var t = tabBtn.dataset.tab;
        document.querySelectorAll('.sidebar-tab').forEach(function (b) { b.classList.toggle('active', b === tabBtn); });
        $('tabProperties').classList.toggle('active', t === 'properties');
        $('tabStage').classList.toggle('active', t === 'stage');
        $('tabInfo').classList.toggle('active', t === 'info');
      });
    });

    els.techniqueSelect.addEventListener('change', function () {
      state.techniqueIndex = parseInt(els.techniqueSelect.value, 10) || 0;
      state.passIndex = 0;
      renderTechniqueSelectors();
      initPassStateFromParsed(state.mtlRaw ? Compiler.parseMaterial(state.mtlRaw) : null, false);
      compileActivePass(); renderInspectorAll();
    });
    els.passSelect.addEventListener('change', function () {
      state.passIndex = parseInt(els.passSelect.value, 10) || 0;
      initPassStateFromParsed(state.mtlRaw ? Compiler.parseMaterial(state.mtlRaw) : null, false);
      compileActivePass(); renderInspectorAll();
    });
    els.btnResetUniforms.addEventListener('click', function () {
      Object.keys(state.origDefines).forEach(function (k) { state.defines[k] = state.origDefines[k]; });
      Object.keys(state.origValues).forEach(function (k) { state.values[k] = cloneVal(state.origValues[k]); });
      compileActivePass(); renderInspectorAll(); updateDirtyUI();
      if (state.codeTab === 'mtl') syncCodeEditorView(true);
      showToast('Reset uniforms & defines');
    });

    // Stage tab
    els.quadSizeMode.addEventListener('change', function () { state.quadSizeMode = els.quadSizeMode.value; applyAutoQuadSize(true); });
    function onCustomQuadInput() {
      state.quadSizeMode = 'custom'; els.quadSizeMode.value = 'custom';
      renderer.setQuadSize(els.quadWidthInput.value, els.quadHeightInput.value);
      els.hudQuadDims.textContent = renderer.quadWidth + '×' + renderer.quadHeight;
    }
    els.quadWidthInput.addEventListener('input', onCustomQuadInput);
    els.quadHeightInput.addEventListener('input', onCustomQuadInput);
    els.quadSizePresets.addEventListener('click', function (e) {
      var btn = e.target.closest('.chip-btn');
      if (!btn) return;
      state.quadSizeMode = 'custom'; els.quadSizeMode.value = 'custom';
      renderer.setQuadSize(btn.dataset.w, btn.dataset.h);
      els.quadWidthInput.value = btn.dataset.w; els.quadHeightInput.value = btn.dataset.h;
      els.hudQuadDims.textContent = renderer.quadWidth + '×' + renderer.quadHeight;
      renderer.fitCamera(0.76); updateZoomHud();
    });
    els.meshSubdivSelect.addEventListener('change', function () { renderer.setSubdivisions(els.meshSubdivSelect.value); });

    function syncVertexColors() {
      var lrgb = hexToRgb01(els.vertexColorPicker.value);
      var la = parseFloat(els.vertexAlphaSlider.value);
      els.vertexAlphaVal.textContent = la.toFixed(2);
      var drgb = hexToRgb01(els.darkColorPicker.value);
      var da = parseFloat(els.darkAlphaSlider.value);
      els.darkAlphaVal.textContent = da.toFixed(2);
      renderer.setVertexColors([lrgb[0], lrgb[1], lrgb[2], la], [drgb[0], drgb[1], drgb[2], da]);
    }
    els.vertexColorPicker.addEventListener('input', syncVertexColors);
    els.vertexAlphaSlider.addEventListener('input', syncVertexColors);
    els.darkColorPicker.addEventListener('input', syncVertexColors);
    els.darkAlphaSlider.addEventListener('input', syncVertexColors);

    els.blendOverrideSelect.addEventListener('change', function () { renderer.blendOverride = els.blendOverrideSelect.value; });
    els.cullOverrideSelect.addEventListener('change', function () { renderer.cullOverride = els.cullOverrideSelect.value; });

    [els.dynTextString, els.dynTextSize, els.dynTextStrokeW, els.dynTextFill, els.dynTextStroke].forEach(function (inp) {
      inp.addEventListener('input', function () { updateDynamicTextTexture(false); });
    });
    els.btnApplyDynText.addEventListener('click', function () { updateDynamicTextTexture(true); });

    [els.chkSimAtlasUv, els.uvRectU, els.uvRectV, els.uvRectW, els.uvRectH].forEach(function (el) {
      el.addEventListener('input', syncAtlasUvRect);
      el.addEventListener('change', syncAtlasUvRect);
    });

    els.chkBackdropEnabled.addEventListener('change', function () { renderer.backdropEnabled = els.chkBackdropEnabled.checked; });
    els.backdropOpacitySlider.addEventListener('input', function () { renderer.backdropOpacity = parseFloat(els.backdropOpacitySlider.value) || 0.85; });
    els.btnPickBackdrop.addEventListener('click', function () { els.backdropFileInput.click(); });
    els.backdropFileInput.addEventListener('change', function () {
      var f = els.backdropFileInput.files && els.backdropFileInput.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          renderer.setBackdropImage(img); renderer.backdropEnabled = true; els.chkBackdropEnabled.checked = true;
          showToast('Backdrop set: ' + f.name);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
      els.backdropFileInput.value = '';
    });

    // Disk Conflict Banner
    els.btnConflictReload.addEventListener('click', function () {
      els.diskConflictBanner.classList.add('hidden');
      if (state.activeItem) loadCatalogItem(state.activeItem, { preserveCamera: true, preserveTime: true }).then(function () { showToast('Reloaded from disk'); });
    });
    els.btnConflictKeep.addEventListener('click', function () { els.diskConflictBanner.classList.add('hidden'); });

    // Save, Screenshot & MCP Modals
    els.btnSaveChanges.addEventListener('click', openSaveModal);
    els.btnCloseSaveModal.addEventListener('click', function () { els.saveModal.classList.add('hidden'); });
    els.saveModal.addEventListener('click', function (e) { if (e.target === els.saveModal) els.saveModal.classList.add('hidden'); });
    els.btnDownloadMtl.addEventListener('click', function () { downloadTextFile((state.mtlName || state.effectName || 'material') + '.mtl', serializeCurrentMaterial()); });
    els.btnDownloadEffect.addEventListener('click', function () { downloadTextFile((state.effectName || 'shader') + '.effect', state.effectSource || ''); });
    els.btnSaveToDisk.addEventListener('click', saveChangesToDisk);

    els.btnScreenshot.addEventListener('click', function () {
      renderFrameNow(0.016);
      var bgCol = state.bgMode === 'checker' ? 'transparent'
        : state.bgMode === 'custom' ? state.customBgHex
        : ({ dark: '#14161c', gray: '#3a4052', black: '#000000', white: '#eef2f7', sky: '#4ea5e8', green: '#00b140' }[state.bgMode] || 'transparent');
      var url = renderer.capturePngDataUrl(bgCol);
      var a = document.createElement('a');
      a.href = url; a.download = (state.mtlName || state.effectName || 'shader') + '_preview.png';
      document.body.appendChild(a); a.click(); a.remove();
      showToast('Saved PNG screenshot');
    });

    els.btnMcpStatus.addEventListener('click', function () { els.mcpModal.classList.remove('hidden'); });
    els.btnCloseMcpModal.addEventListener('click', function () { els.mcpModal.classList.add('hidden'); });
    els.btnCloseMcpModalFooter.addEventListener('click', function () { els.mcpModal.classList.add('hidden'); });
    els.mcpModal.addEventListener('click', function (e) { if (e.target === els.mcpModal) els.mcpModal.classList.add('hidden'); });
    els.chkAutoReload.addEventListener('change', function () { if (liveBridge) liveBridge.setAutoReload(els.chkAutoReload.checked); });
    els.btnCopyMcpConfig.addEventListener('click', function () {
      navigator.clipboard.writeText(els.mcpConfigSnippet.textContent || '').then(function () { showToast('Copied MCP JSON config'); }).catch(function () {});
    });

    // Global Drag & Drop
    var dragDepth = 0;
    window.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault(); dragDepth++; els.globalDropOverlay.classList.remove('hidden');
    });
    window.addEventListener('dragover', function (e) {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
    });
    window.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) els.globalDropOverlay.classList.add('hidden');
    });
    window.addEventListener('drop', function (e) {
      e.preventDefault(); dragDepth = 0; els.globalDropOverlay.classList.add('hidden');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) handleDroppedOrSelectedFiles(e.dataTransfer.files);
    });

    // Clipboard Image Paste (Ctrl+V)
    window.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          var blob = items[i].getAsFile();
          if (blob) { e.preventDefault(); bindImageFile(els.activeSamplerSelect.value || 'texture', blob); return; }
        }
      }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        els.mcpModal.classList.add('hidden');
        els.saveModal.classList.add('hidden');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault(); openSaveModal(); return;
      }

      var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space') {
        e.preventDefault(); state.playing = !state.playing;
        els.btnPlayPause.textContent = state.playing ? '❚❚' : '▶';
      } else if (e.key === '1') setViewMode('preview');
      else if (e.key === '2') setViewMode('split');
      else if (e.key.toLowerCase() === 'r') { state.time = 0; els.timeNumericInput.value = '0.00'; }
      else if (e.key.toLowerCase() === 'f') { renderer.fitCamera(0.76); updateZoomHud(); }
      else if (e.key === '0') { renderer.camera.zoom = 1.0; renderer.camera.x = 0; renderer.camera.y = 0; updateZoomHud(); }
      else if (e.key.toLowerCase() === 'g') { renderer.showQuadBounds = !renderer.showQuadBounds; els.btnToggleBounds.classList.toggle('active', renderer.showQuadBounds); }
      else if (e.key.toLowerCase() === 'c') toggleCodeDock();
      else if (e.key.toLowerCase() === 'b') toggleBottomDock();
      else if (e.key.toLowerCase() === 'i') toggleRightSidebar();
      else if (e.key === 'ArrowLeft') {
        state.playing = false; els.btnPlayPause.textContent = '▶';
        state.time = Math.max(0, state.time - 1 / 60); els.timeNumericInput.value = state.time.toFixed(2);
      } else if (e.key === 'ArrowRight') {
        state.playing = false; els.btnPlayPause.textContent = '▶';
        state.time += 1 / 60; els.timeNumericInput.value = state.time.toFixed(2);
      }
    });
  }

  // ===========================================================================
  // Bootstrap
  // ===========================================================================
  async function boot() {
    initCodeEditor();
    initBaker();
    renderBuiltinTexturesGrid();
    bindBuiltinTexture('texture', 'hero-emblem', false);
    initViewportInteractions();
    initResizers();
    wireEvents();
    initLiveBridge();

    await scanWorkspace();

    var firstMtl = state.workspaceShaders.find(function (it) { return it.kind === 'material'; })
      || state.workspaceShaders[0];
    if (firstMtl) {
      await loadCatalogItem(firstMtl);
    }

    requestAnimationFrame(tick);
  }

  boot();
}());
