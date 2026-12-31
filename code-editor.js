/**
 * ShaderCodeEditor — Zero-Dependency VS Code + Neovim Hybrid Editor for Cocos 2.4 .effect, .mtl (JSON), and GLSL Review.
 *
 * Features:
 *  - Dual-layer synchronized syntax highlighting + transparent caret textarea (editable & read-only buffer modes)
 *  - Wrap Line Mode toggle with ResizeObserver width parity & exact wrapped-line gutter height synchronization
 *  - Full Neovim-tailored Vim Mode (Normal, Insert, Visual, V-Line, Ex Command :, Search / ?) with block cursor,
 *    hybrid relative line numbers, active-line highlight, yank flash, and per-buffer Undo/Redo history
 *  - Floating Hover Code Description popup (`K` / `<Space>ch`), Go-to-Definition (`gd` + readonly library temp buffers),
 *    Quick Rename in File popup (`<Space>rn` / `<Space>ri` / `F2`), and Line Swap (`<C-k>` / `<C-j>`)
 *  - Floating IntelliSense / Autocomplete popup (`Ctrl+Space`, `↑/↓`, `Ctrl+J/K`, `Tab`/`Enter`/`Ctrl+Y`)
 *  - Switchable Editor Themes: One Dark Pro, VS Dark+, Tokyo Night, Monokai Pro
 */
(function (global) {
  'use strict';

  var Intel = global.Cocos24CodeIntel;
  var VimLib = global.ShaderVimEngine;

  var THEMES = [
    { id: 'one-dark', name: 'One Dark Pro' },
    { id: 'vs-dark', name: 'VS Code Dark+' },
    { id: 'tokyo-night', name: 'Tokyo Night' },
    { id: 'monokai', name: 'Monokai Pro' }
  ];

  var LINE_HEIGHT = 19.2;

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Injects `<mark class="...">` highlights for plain-text character ranges into already-highlighted
   * `<span class="tok-*">...</span>` HTML without corrupting tags or HTML entities.
   * Because marks live inside the normal text flow, they wrap and align identically in both Wrap ON and Wrap OFF modes.
   */
  function applyRangeMarksToHtml(html, ranges) {
    if (!ranges || ranges.length === 0) return html;

    // Sort and normalize non-overlapping ranges
    var sorted = ranges
      .filter(function (r) { return r && r.end > r.start; })
      .sort(function (a, b) { return a.start - b.start; });
    if (sorted.length === 0) return html;

    var out = '';
    var i = 0;
    var len = html.length;
    var plainIdx = 0;
    var rIdx = 0;
    var activeClass = null;

    function syncMarkState() {
      while (rIdx < sorted.length && sorted[rIdx].end <= plainIdx) rIdx++;
      var cur = rIdx < sorted.length ? sorted[rIdx] : null;
      var desired = (cur && plainIdx >= cur.start && plainIdx < cur.end) ? cur.cls : null;
      if (desired !== activeClass) {
        if (activeClass) out += '</mark>';
        if (desired) out += '<mark class="' + desired + '">';
        activeClass = desired;
      }
    }

    while (i < len) {
      var ch = html[i];
      if (ch === '<') {
        // Close mark across HTML tag boundary so DOM nesting stays 100% valid
        var reopen = activeClass;
        if (activeClass) {
          out += '</mark>';
          activeClass = null;
        }
        var closeTag = html.indexOf('>', i);
        if (closeTag < 0) {
          out += html.slice(i);
          break;
        }
        out += html.slice(i, closeTag + 1);
        i = closeTag + 1;
        if (reopen) {
          // Will reopen on next plain char via syncMarkState
        }
        continue;
      }

      syncMarkState();

      if (ch === '&') {
        var semi = html.indexOf(';', i);
        if (semi > i && semi - i <= 8) {
          out += html.slice(i, semi + 1);
          i = semi + 1;
          plainIdx++;
          continue;
        }
      }

      out += ch;
      i++;
      plainIdx++;
    }

    if (activeClass) out += '</mark>';
    return out;
  }

  function createCodeEditor(mountEl, opts) {
    var o = opts || {};
    var lang = 'effect';
    var readOnly = false;
    var bufferId = 'effect';
    var theme = 'one-dark';
    var wrapEnabled = false;
    var vimEnabled = true;
    var relativeNumbers = true;
    var errorLines = new Set();

    var extraProvider = o.getExtraContext || function () { return {}; };
    var onChangeCb = o.onChange || function () {};
    var onCursorCb = o.onCursor || function () {};
    var onCompileShortcut = o.onCompileShortcut || function () {};
    var onSaveShortcut = o.onSaveShortcut || function () {};
    var onGoToDefCb = o.onGoToDefinition || function () {};
    var onJumpBackCb = o.onJumpBack || function () {};
    var onJumpForwardCb = o.onJumpForward || function () {};
    var onSwitchTabDeltaCb = o.onSwitchTabDelta || function () {};
    var onCloseTempTabCb = o.onCloseTempTab || function () {};
    var onWrapChangeCb = o.onWrapChange || function () {};
    var onVimStateCb = o.onVimStateChange || function () {};

    try {
      var savedTheme = localStorage.getItem('shaderPreviewEditorTheme');
      if (savedTheme && THEMES.some(function (t) { return t.id === savedTheme; })) theme = savedTheme;
      var savedWrap = localStorage.getItem('shaderPreviewEditorWrap');
      if (savedWrap !== null) wrapEnabled = (savedWrap === '1');
      var savedVim = localStorage.getItem('shaderPreviewEditorVim');
      if (savedVim !== null) vimEnabled = (savedVim === '1');
    } catch (_) {}

    // =========================================================================
    // Build Editor DOM inside mountEl
    // =========================================================================
    mountEl.innerHTML = '';
    mountEl.className = 'ce-root theme-' + theme;

    var gutterEl = document.createElement('div');
    gutterEl.className = 'ce-gutter';

    var stageEl = document.createElement('div');
    stageEl.className = 'ce-stage';

    var activeLineEl = document.createElement('div');
    activeLineEl.className = 'ce-active-line';

    var highlightPre = document.createElement('pre');
    highlightPre.className = 'ce-highlight';
    highlightPre.setAttribute('aria-hidden', 'true');

    var textarea = document.createElement('textarea');
    textarea.className = 'ce-textarea';
    textarea.spellcheck = false;
    textarea.autocomplete = 'off';
    textarea.autocapitalize = 'off';
    textarea.setAttribute('wrap', wrapEnabled ? 'soft' : 'off');

    var vimCursorEl = document.createElement('div');
    vimCursorEl.className = 'ce-vim-cursor hidden';
    vimCursorEl.setAttribute('aria-hidden', 'true');

    // Hidden mirror div for exact caret & block-cursor pixel coordinates
    var mirrorDiv = document.createElement('div');
    mirrorDiv.className = 'ce-caret-mirror';

    // Hidden wrap-height measurer for wrapped line-number gutter sync
    var wrapMeasureDiv = document.createElement('div');
    wrapMeasureDiv.className = 'ce-wrap-measure';

    // Floating IntelliSense popup
    var popupEl = document.createElement('div');
    popupEl.className = 'ce-suggest-popup hidden';
    var popupListEl = document.createElement('div');
    popupListEl.className = 'ce-suggest-list';
    var popupDocEl = document.createElement('div');
    popupDocEl.className = 'ce-suggest-doc';
    popupEl.appendChild(popupListEl);
    popupEl.appendChild(popupDocEl);

    // Floating Hover Code Description popup ([n, K] / <Space>ch)
    var hoverEl = document.createElement('div');
    hoverEl.className = 'ce-hover-popup hidden';

    // Floating Quick Rename popup ([n, <Space>rn] / <Space>ri / F2)
    var renameEl = document.createElement('div');
    renameEl.className = 'ce-rename-popup hidden';
    renameEl.innerHTML =
      '<div class="ce-rename-head">' +
        '<span class="ce-rename-title">Rename Symbol</span>' +
        '<span class="ce-rename-count"></span>' +
      '</div>' +
      '<div class="ce-rename-body">' +
        '<input type="text" class="ce-rename-input" spellcheck="false" autocomplete="off" />' +
        '<button type="button" class="btn btn-xs btn-accent-soft ce-rename-ok">Apply</button>' +
      '</div>' +
      '<div class="ce-rename-hint">Enter to rename in file · Esc to cancel</div>';
    var renameCountEl = renameEl.querySelector('.ce-rename-count');
    var renameInputEl = renameEl.querySelector('.ce-rename-input');
    var renameApplyBtn = renameEl.querySelector('.ce-rename-ok');

    // Bottom Vim Ex-Command / Search bar (`:`, `/`, `?`)
    var cmdBarEl = document.createElement('div');
    cmdBarEl.className = 'ce-cmd-bar hidden';
    var cmdPrefixEl = document.createElement('span');
    cmdPrefixEl.className = 'ce-cmd-prefix';
    var cmdInputEl = document.createElement('input');
    cmdInputEl.type = 'text';
    cmdInputEl.className = 'ce-cmd-input';
    cmdInputEl.spellcheck = false;
    cmdInputEl.autocomplete = 'off';
    cmdBarEl.appendChild(cmdPrefixEl);
    cmdBarEl.appendChild(cmdInputEl);

    stageEl.appendChild(activeLineEl);
    stageEl.appendChild(highlightPre);
    stageEl.appendChild(textarea);
    stageEl.appendChild(vimCursorEl);
    stageEl.appendChild(mirrorDiv);
    stageEl.appendChild(wrapMeasureDiv);

    mountEl.appendChild(gutterEl);
    mountEl.appendChild(stageEl);
    mountEl.appendChild(popupEl);
    mountEl.appendChild(hoverEl);
    mountEl.appendChild(renameEl);
    mountEl.appendChild(cmdBarEl);

    // =========================================================================
    // Internal Editor State
    // =========================================================================
    var suggestState = { open: false, items: [], selectedIdx: 0, replaceStart: 0, replaceEnd: 0 };
    var renameState = { open: false, oldWord: '', occurrences: [], originOffset: 0 };
    var cmdState = { open: false, prefix: ':', onSubmit: null, onInput: null, onCancel: null };
    var searchHighlights = { matches: [], activeIdx: -1 };
    var yankFlashRange = null;
    var yankFlashTimer = null;
    var hoverOpen = false;

    var activeLine = 1;
    var visualHeadOffset = -1;
    var lineHeights = []; // cached pixel heights per line when wrap is enabled
    var lastLineCount = 0;

    // Per-buffer undo/redo stacks (each entry: { value, start, end })
    var historyByBuffer = {};
    var insertSessionSnapshot = null;

    function getHistory() {
      if (!historyByBuffer[bufferId]) {
        historyByBuffer[bufferId] = { undo: [], redo: [] };
      }
      return historyByBuffer[bufferId];
    }

    function pushUndoSnapshot(snap) {
      if (readOnly) return;
      var h = getHistory();
      var entry = snap || {
        value: textarea.value,
        start: textarea.selectionStart || 0,
        end: textarea.selectionEnd || 0
      };
      var top = h.undo[h.undo.length - 1];
      if (top && top.value === entry.value) return;
      h.undo.push(entry);
      if (h.undo.length > 200) h.undo.shift();
      h.redo.length = 0;
    }

    function performUndo() {
      if (readOnly) return false;
      var h = getHistory();
      if (h.undo.length === 0) return false;
      var prev = h.undo.pop();
      h.redo.push({
        value: textarea.value,
        start: textarea.selectionStart || 0,
        end: textarea.selectionEnd || 0
      });
      textarea.value = prev.value;
      textarea.setSelectionRange(prev.start, prev.end);
      visualHeadOffset = prev.start;
      refreshAll(true);
      onChangeCb(textarea.value);
      return true;
    }

    function performRedo() {
      if (readOnly) return false;
      var h = getHistory();
      if (h.redo.length === 0) return false;
      var next = h.redo.pop();
      h.undo.push({
        value: textarea.value,
        start: textarea.selectionStart || 0,
        end: textarea.selectionEnd || 0
      });
      textarea.value = next.value;
      textarea.setSelectionRange(next.start, next.end);
      visualHeadOffset = next.start;
      refreshAll(true);
      onChangeCb(textarea.value);
      return true;
    }

    // =========================================================================
    // Layout Sync, Wrap Line Mode & Wrapped Gutter Synchronization
    // =========================================================================
    function syncLayoutMetrics() {
      var cw = textarea.clientWidth;
      if (cw > 0) {
        if (wrapEnabled) {
          highlightPre.style.width = cw + 'px';
          highlightPre.style.right = 'auto';
          mirrorDiv.style.width = cw + 'px';
          wrapMeasureDiv.style.width = cw + 'px';
        } else {
          highlightPre.style.width = '';
          highlightPre.style.right = '';
          mirrorDiv.style.width = cw + 'px';
          wrapMeasureDiv.style.width = '';
        }
      }
    }

    function computeWrappedLineHeights() {
      var lines = textarea.value.split('\n');
      if (!wrapEnabled) {
        lineHeights = lines.map(function () { return LINE_HEIGHT; });
        return lineHeights;
      }
      syncLayoutMetrics();
      if (textarea.clientWidth <= 20) {
        lineHeights = lines.map(function () { return LINE_HEIGHT; });
        return lineHeights;
      }
      var frag = document.createDocumentFragment();
      for (var i = 0; i < lines.length; i++) {
        var row = document.createElement('div');
        row.className = 'ce-wm-row';
        row.textContent = lines[i] || ' ';
        frag.appendChild(row);
      }
      wrapMeasureDiv.innerHTML = '';
      wrapMeasureDiv.appendChild(frag);
      var out = new Array(lines.length);
      var children = wrapMeasureDiv.children;
      for (var j = 0; j < children.length; j++) {
        var h = children[j].getBoundingClientRect().height;
        out[j] = h >= LINE_HEIGHT * 0.9 ? h : LINE_HEIGHT;
      }
      lineHeights = out;
      return out;
    }

    function renderGutter() {
      var lines = textarea.value.split('\n');
      var lineCount = Math.max(1, lines.length);
      lastLineCount = lineCount;
      var heights = computeWrappedLineHeights();
      var useRel = vimEnabled && relativeNumbers;

      var html = '';
      for (var i = 1; i <= lineCount; i++) {
        var cls = 'ce-ln';
        if (i === activeLine) cls += ' active';
        if (errorLines.has(i)) cls += ' err';
        var label = (useRel && i !== activeLine) ? String(Math.abs(i - activeLine)) : String(i);
        var styleStr = wrapEnabled ? (' style="height:' + heights[i - 1].toFixed(2) + 'px"') : '';
        html += '<div class="' + cls + '"' + styleStr + '>' + label + '</div>';
      }
      gutterEl.innerHTML = html;
      gutterEl.scrollTop = textarea.scrollTop;
    }

    function updateGutterActiveNumbers() {
      var useRel = vimEnabled && relativeNumbers;
      var children = gutterEl.children;
      for (var i = 0; i < children.length; i++) {
        var ln = i + 1;
        var el = children[i];
        var isAct = (ln === activeLine);
        el.classList.toggle('active', isAct);
        if (useRel) {
          el.textContent = isAct ? String(ln) : String(Math.abs(ln - activeLine));
        } else {
          el.textContent = String(ln);
        }
      }
    }

    function collectActiveHighlightMarks() {
      var marks = [];
      if (yankFlashRange) {
        marks.push({ start: yankFlashRange.start, end: yankFlashRange.end, cls: 'ce-hl-yank' });
      }
      if (renameState.open && renameState.occurrences.length > 0) {
        renameState.occurrences.forEach(function (occ) {
          marks.push({ start: occ.start, end: occ.end, cls: 'ce-hl-rename' });
        });
      } else if (searchHighlights.matches.length > 0) {
        searchHighlights.matches.forEach(function (m, idx) {
          marks.push({
            start: m.start,
            end: m.end,
            cls: idx === searchHighlights.activeIdx ? 'ce-hl-search-cur' : 'ce-hl-search'
          });
        });
      }
      return marks;
    }

    function renderHighlight() {
      syncLayoutMetrics();
      var src = textarea.value;
      var html = Intel ? Intel.highlight(src, lang) : escapeHtml(src);
      var marks = collectActiveHighlightMarks();
      if (marks.length > 0) {
        html = applyRangeMarksToHtml(html, marks);
      }
      highlightPre.innerHTML = html + '\n';
    }

    function measureCharCoords(offset) {
      syncLayoutMetrics();
      var val = textarea.value;
      var pos = Math.max(0, Math.min(val.length, offset));
      var textBefore = val.slice(0, pos);
      var ch = val[pos];
      var displayCh = (!ch || ch === '\n') ? ' ' : ch;

      mirrorDiv.textContent = '';
      mirrorDiv.appendChild(document.createTextNode(textBefore));
      var span = document.createElement('span');
      span.className = 'ce-mirror-char';
      span.textContent = displayCh;
      mirrorDiv.appendChild(span);

      return {
        x: span.offsetLeft - textarea.scrollLeft,
        y: span.offsetTop - textarea.scrollTop,
        w: Math.max(7.2, span.offsetWidth || 7.2),
        h: Math.max(LINE_HEIGHT, span.offsetHeight || LINE_HEIGHT),
        rawTop: span.offsetTop
      };
    }

    function updateVimVisuals() {
      var isBlock = vimEngine && vimEngine.isBlockCursorMode();
      mountEl.classList.toggle('ce-vim-active', vimEnabled);
      mountEl.classList.toggle('ce-vim-block', isBlock);

      // Update active-line bar (cursorline)
      var lineTop = 10;
      var lineH = LINE_HEIGHT;
      if (wrapEnabled && gutterEl.children[activeLine - 1]) {
        lineTop = gutterEl.children[activeLine - 1].offsetTop;
        lineH = lineHeights[activeLine - 1] || LINE_HEIGHT;
      } else {
        lineTop = 10 + (activeLine - 1) * LINE_HEIGHT;
      }
      activeLineEl.style.top = (lineTop - textarea.scrollTop) + 'px';
      activeLineEl.style.height = lineH + 'px';
      activeLineEl.classList.toggle('hidden', !vimEnabled);

      if (!isBlock) {
        vimCursorEl.classList.add('hidden');
        return;
      }

      var mode = vimEngine.getMode();
      var caretPos = (mode === 'visual' || mode === 'visual-line') && visualHeadOffset >= 0
        ? visualHeadOffset
        : (textarea.selectionStart || 0);
      var c = measureCharCoords(caretPos);

      // Hide block cursor if scrolled out of stage bounds
      if (c.y < -LINE_HEIGHT || c.y > stageEl.clientHeight || c.x < 0 || c.x > stageEl.clientWidth) {
        vimCursorEl.classList.add('hidden');
        return;
      }

      vimCursorEl.classList.remove('hidden');
      vimCursorEl.style.left = c.x + 'px';
      vimCursorEl.style.top = c.y + 'px';
      vimCursorEl.style.width = c.w + 'px';
      vimCursorEl.style.height = LINE_HEIGHT + 'px';
      vimCursorEl.classList.toggle('visual', mode === 'visual' || mode === 'visual-line');
    }

    function ensureCursorVisible(offset) {
      var c = measureCharCoords(offset);
      var viewH = textarea.clientHeight || 300;
      var viewW = textarea.clientWidth || 300;
      var padY = LINE_HEIGHT * 2;
      if (c.y < padY) {
        textarea.scrollTop = Math.max(0, c.rawTop - padY);
      } else if (c.y + LINE_HEIGHT > viewH - padY) {
        textarea.scrollTop = Math.max(0, c.rawTop - viewH + padY + LINE_HEIGHT);
      }
      if (!wrapEnabled) {
        var rawLeft = c.x + textarea.scrollLeft;
        if (c.x < 16) textarea.scrollLeft = Math.max(0, rawLeft - 32);
        else if (c.x > viewW - 24) textarea.scrollLeft = Math.max(0, rawLeft - viewW + 48);
      }
      syncScroll();
    }

    function syncScroll() {
      highlightPre.scrollTop = textarea.scrollTop;
      highlightPre.scrollLeft = wrapEnabled ? 0 : textarea.scrollLeft;
      gutterEl.scrollTop = textarea.scrollTop;
      updateVimVisuals();
      if (suggestState.open) positionPopupAtCaret(popupEl, 340, 220);
      if (hoverOpen) positionPopupAtCaret(hoverEl, 380, 260);
      if (renameState.open) positionRenamePopup();
    }

    function getLineCol(offset) {
      var before = textarea.value.slice(0, offset);
      var lines = before.split('\n');
      return { line: lines.length, col: lines[lines.length - 1].length + 1 };
    }

    function updateCursorStatus() {
      var mode = vimEngine ? vimEngine.getMode() : 'normal';
      var pos = (vimEnabled && (mode === 'visual' || mode === 'visual-line') && visualHeadOffset >= 0)
        ? visualHeadOffset
        : (textarea.selectionStart || 0);
      var lc = getLineCol(pos);
      if (lc.line !== activeLine) {
        activeLine = lc.line;
        updateGutterActiveNumbers();
      }
      updateVimVisuals();
      var sym = Intel ? Intel.getSymbolAtCursor(textarea.value, pos, lang) : { scope: lang, word: '', info: null };
      onCursorCb({ line: lc.line, col: lc.col, scope: sym.scope, word: sym.word, info: sym.info });
    }

    function refreshAll(forceGutter) {
      renderHighlight();
      var newCount = Math.max(1, textarea.value.split('\n').length);
      if (forceGutter || wrapEnabled || newCount !== lastLineCount) {
        renderGutter();
      }
      syncScroll();
      updateCursorStatus();
    }

    function positionPopupAtCaret(el, maxW, estH) {
      var pos = textarea.selectionStart || 0;
      var coords = measureCharCoords(pos);
      var gutterW = gutterEl.offsetWidth || 44;
      var rootW = mountEl.clientWidth || 420;
      var rootH = mountEl.clientHeight || 500;
      var popW = Math.min(maxW, rootW - 16);

      var left = Math.max(8, Math.min(rootW - popW - 8, gutterW + coords.x));
      var top = coords.y + LINE_HEIGHT + 4;
      if (top + estH > rootH - 12) {
        top = Math.max(8, coords.y - estH - 6);
      }
      el.style.left = left + 'px';
      el.style.top = top + 'px';
      el.style.width = popW + 'px';
    }

    // =========================================================================
    // Floating Hover Code Description Popup ([n, K] / <Space>ch)
    // =========================================================================
    function hideHover() {
      hoverOpen = false;
      hoverEl.classList.add('hidden');
    }

    function showHover() {
      if (!Intel) return;
      hideSuggest();
      var pos = textarea.selectionStart || 0;
      ensureCursorVisible(pos);
      var info = Intel.getHoverInfo(textarea.value, pos, lang, extraProvider());
      if (!info) {
        notifyVimMessage('No description for symbol under cursor');
        return;
      }

      var membersHtml = '';
      if (info.members && Object.keys(info.members).length > 0) {
        var rows = Object.keys(info.members).map(function (k) {
          return '<div class="ce-hover-member"><code>.' + escapeHtml(k) + '</code><span>' + escapeHtml(info.members[k]) + '</span></div>';
        }).join('');
        membersHtml = '<div class="ce-hover-members">' + rows + '</div>';
      }

      var previewHtml = info.codePreview
        ? '<pre class="ce-hover-code">' + Intel.highlightGlsl(info.codePreview) + '</pre>'
        : '';

      var defBtnHtml = info.canGoToDef
        ? '<button type="button" class="ce-hover-def-btn" title="Jump to definition (gd)">' + escapeHtml(info.defHint || 'gd -> Definition') + '</button>'
        : '';

      hoverEl.innerHTML =
        '<div class="ce-hover-head">' +
          '<span class="ce-kind ce-kind-' + escapeHtml(info.kind || 'fn') + '">' + escapeHtml(info.kind || 'sym') + '</span>' +
          '<strong class="ce-hover-title">' + escapeHtml(info.title) + '</strong>' +
          '<span class="ce-hover-src">' + escapeHtml(info.sourceTag || '') + '</span>' +
          '<button type="button" class="ce-hover-close" title="Close (Esc)">×</button>' +
        '</div>' +
        (info.signature ? '<div class="ce-hover-sig"><code>' + escapeHtml(info.signature) + '</code></div>' : '') +
        (info.doc ? '<div class="ce-hover-doc">' + escapeHtml(info.doc).replace(/\n/g, '<br/>') + '</div>' : '') +
        membersHtml +
        previewHtml +
        (defBtnHtml ? '<div class="ce-hover-foot">' + defBtnHtml + '</div>' : '');

      var closeBtn = hoverEl.querySelector('.ce-hover-close');
      if (closeBtn) closeBtn.addEventListener('click', function () { hideHover(); textarea.focus(); });
      var defBtn = hoverEl.querySelector('.ce-hover-def-btn');
      if (defBtn) defBtn.addEventListener('click', function () { hideHover(); triggerGoToDefinition(); });

      hoverOpen = true;
      hoverEl.classList.remove('hidden');
      // Measure real height to place cleanly above/below caret
      var realH = Math.min(280, hoverEl.offsetHeight || 160);
      positionPopupAtCaret(hoverEl, 390, realH);
    }

    // =========================================================================
    // Go to Definition ([n, gd])
    // =========================================================================
    function triggerGoToDefinition() {
      if (!Intel) return;
      hideHover();
      hideSuggest();
      var pos = textarea.selectionStart || 0;
      var def = Intel.findDefinition(textarea.value, pos, lang, extraProvider());
      if (!def) {
        notifyVimMessage('No definition found');
        return;
      }
      onGoToDefCb({
        definition: def,
        from: {
          bufferId: bufferId,
          offset: pos,
          scrollTop: textarea.scrollTop
        }
      });
    }

    // =========================================================================
    // Quick Rename in File Popup ([n, <Space>rn] / <Space>ri / F2)
    // =========================================================================
    function positionRenamePopup() {
      var coords = measureCharCoords(renameState.originOffset);
      var gutterW = gutterEl.offsetWidth || 44;
      var rootW = mountEl.clientWidth || 420;
      var popW = Math.min(280, rootW - 16);
      var popH = 84;
      var left = Math.max(8, Math.min(rootW - popW - 8, gutterW + coords.x));
      var top = coords.y - popH - 6;
      if (top < 8) top = coords.y + LINE_HEIGHT + 6;
      renameEl.style.left = left + 'px';
      renameEl.style.top = top + 'px';
      renameEl.style.width = popW + 'px';
    }

    function closeRenamePopup(refocus) {
      if (!renameState.open) return;
      renameState.open = false;
      renameState.occurrences = [];
      renameEl.classList.add('hidden');
      renderHighlight();
      if (refocus !== false) textarea.focus();
    }

    function openRenamePopup() {
      if (readOnly) {
        notifyVimMessage('Cannot rename in readonly buffer');
        return;
      }
      if (!Intel) return;
      hideHover();
      hideSuggest();

      var pos = textarea.selectionStart || 0;
      ensureCursorVisible(pos);
      var id = Intel.getIdentifierAtOffset(textarea.value, pos, false);
      if (!id.word) {
        notifyVimMessage('No identifier under cursor');
        return;
      }

      var occs = Intel.findSymbolOccurrences(textarea.value, id.word, lang);
      if (occs.length === 0) {
        notifyVimMessage('Symbol not renameable');
        return;
      }

      renameState.open = true;
      renameState.oldWord = id.word;
      renameState.occurrences = occs;
      renameState.originOffset = id.start;

      renameCountEl.textContent = occs.length + (occs.length === 1 ? ' match' : ' matches');
      renameInputEl.value = id.word;
      renameEl.classList.remove('hidden');
      positionRenamePopup();
      renderHighlight();

      setTimeout(function () {
        renameInputEl.focus();
        renameInputEl.select();
      }, 0);
    }

    function applyRename() {
      if (!renameState.open) return;
      var newName = (renameInputEl.value || '').trim();
      var oldName = renameState.oldWord;
      var occs = renameState.occurrences.slice();
      var origin = renameState.originOffset;

      if (!newName || newName === oldName) {
        closeRenamePopup(true);
        return;
      }
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(newName)) {
        notifyVimMessage('Invalid identifier: ' + newName);
        renameInputEl.classList.add('invalid');
        setTimeout(function () { renameInputEl.classList.remove('invalid'); }, 600);
        return;
      }

      pushUndoSnapshot();
      var val = textarea.value;
      var out = '';
      var last = 0;
      var cursorDelta = 0;
      for (var i = 0; i < occs.length; i++) {
        var occ = occs[i];
        out += val.slice(last, occ.start) + newName;
        if (occ.start < origin) cursorDelta += (newName.length - oldName.length);
        last = occ.end;
      }
      out += val.slice(last);

      renameState.open = false;
      renameState.occurrences = [];
      renameEl.classList.add('hidden');

      var nextPos = Math.max(0, Math.min(out.length, origin + cursorDelta));
      textarea.value = out;
      textarea.setSelectionRange(nextPos, nextPos);
      visualHeadOffset = nextPos;
      textarea.focus();
      refreshAll(true);
      onChangeCb(out);
      notifyVimMessage('Renamed "' + oldName + '" -> "' + newName + '" (' + occs.length + ')');
    }

    renameInputEl.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        applyRename();
      } else if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'c')) {
        e.preventDefault();
        closeRenamePopup(true);
      }
    });
    renameApplyBtn.addEventListener('click', applyRename);

    // =========================================================================
    // Bottom Ex Command / Search Bar (`:`, `/`, `?`)
    // =========================================================================
    function closeCommandBar(cancelled) {
      if (!cmdState.open) return;
      var onCancel = cmdState.onCancel;
      cmdState.open = false;
      cmdBarEl.classList.add('hidden');
      textarea.focus();
      if (cancelled && onCancel) onCancel();
    }

    function openCommandBar(prefix, initial, onSubmit, onInput, onCancel) {
      hideHover();
      hideSuggest();
      closeRenamePopup(false);
      cmdState.open = true;
      cmdState.prefix = prefix;
      cmdState.onSubmit = onSubmit;
      cmdState.onInput = onInput;
      cmdState.onCancel = onCancel;
      cmdPrefixEl.textContent = prefix;
      cmdInputEl.value = initial || '';
      cmdBarEl.classList.remove('hidden');
      setTimeout(function () {
        cmdInputEl.focus();
        cmdInputEl.setSelectionRange(cmdInputEl.value.length, cmdInputEl.value.length);
      }, 0);
    }

    cmdInputEl.addEventListener('input', function () {
      if (cmdState.open && cmdState.onInput) cmdState.onInput(cmdInputEl.value);
    });
    cmdInputEl.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        var val = cmdInputEl.value;
        var submit = cmdState.onSubmit;
        cmdState.open = false;
        cmdBarEl.classList.add('hidden');
        textarea.focus();
        if (submit) submit(val);
      } else if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'c')) {
        e.preventDefault();
        closeCommandBar(true);
      }
    });

    // =========================================================================
    // Floating IntelliSense / Autocomplete Popup
    // =========================================================================
    function renderSuggestPopup() {
      if (!suggestState.open || suggestState.items.length === 0) {
        popupEl.classList.add('hidden');
        return;
      }
      popupEl.classList.remove('hidden');
      positionPopupAtCaret(popupEl, 340, 220);

      var frag = document.createDocumentFragment();
      suggestState.items.forEach(function (it, idx) {
        var row = document.createElement('div');
        row.className = 'ce-suggest-item' + (idx === suggestState.selectedIdx ? ' selected' : '');
        row.innerHTML =
          '<span class="ce-kind ce-kind-' + it.kind + '">' + it.kind + '</span>' +
          '<span class="ce-sug-label">' + escapeHtml(it.label) + '</span>' +
          '<span class="ce-sug-detail">' + escapeHtml(it.detail || '') + '</span>';
        row.addEventListener('mousedown', function (e) {
          e.preventDefault();
          suggestState.selectedIdx = idx;
          acceptSuggestion();
        });
        frag.appendChild(row);
      });
      popupListEl.innerHTML = '';
      popupListEl.appendChild(frag);

      var sel = suggestState.items[suggestState.selectedIdx];
      if (sel) {
        popupDocEl.innerHTML =
          '<strong>' + escapeHtml(sel.label) + '</strong>' +
          (sel.detail ? (' <span class="muted">· ' + escapeHtml(sel.detail) + '</span>') : '') +
          (sel.doc ? ('<div class="ce-sug-doc-body">' + escapeHtml(sel.doc) + '</div>') : '');
      }

      var selRow = popupListEl.children[suggestState.selectedIdx];
      if (selRow) selRow.scrollIntoView({ block: 'nearest' });
    }

    function triggerSuggest(explicit) {
      if (readOnly || !Intel) {
        hideSuggest();
        return;
      }
      if (vimEnabled && vimEngine && vimEngine.getMode() !== 'insert') {
        hideSuggest();
        return;
      }
      var pos = textarea.selectionStart || 0;
      var comp = Intel.getCompletions(textarea.value, pos, lang, extraProvider());
      if (!comp || !comp.items || comp.items.length === 0) {
        hideSuggest();
        return;
      }
      if (!explicit) {
        var prevChar = textarea.value[pos - 1] || '';
        if (comp.prefix.length < 1 && prevChar !== '.' && prevChar !== '<') {
          hideSuggest();
          return;
        }
      }
      suggestState.open = true;
      suggestState.items = comp.items;
      suggestState.selectedIdx = 0;
      suggestState.replaceStart = comp.replaceStart;
      suggestState.replaceEnd = comp.replaceEnd;
      renderSuggestPopup();
    }

    function hideSuggest() {
      suggestState.open = false;
      popupEl.classList.add('hidden');
    }

    function acceptSuggestion() {
      if (!suggestState.open) return false;
      var chosen = suggestState.items[suggestState.selectedIdx];
      if (!chosen) return false;

      pushUndoSnapshot();
      var insertText = chosen.insert !== undefined ? chosen.insert : chosen.label;
      var val = textarea.value;
      var nextVal = val.slice(0, suggestState.replaceStart) + insertText + val.slice(suggestState.replaceEnd);
      var newCaret = suggestState.replaceStart + insertText.length;

      textarea.value = nextVal;
      textarea.setSelectionRange(newCaret, newCaret);
      hideSuggest();
      refreshAll(true);
      onChangeCb(nextVal);
      return true;
    }

    // =========================================================================
    // Comment Toggle Helper (Shared by Vim `<C-/>` and Standard `Ctrl+/`)
    // =========================================================================
    function toggleLineCommentRange(startLineIdx, endLineIdx) {
      if (readOnly) { notifyVimMessage('Buffer is readonly'); return; }
      pushUndoSnapshot();
      var lines = textarea.value.split('\n');
      var s = Math.max(0, Math.min(lines.length - 1, startLineIdx));
      var e = Math.max(s, Math.min(lines.length - 1, endLineIdx));
      var slice = lines.slice(s, e + 1);
      var allCommented = slice.every(function (l) { return /^\s*\/\//.test(l) || !l.trim(); });
      for (var i = s; i <= e; i++) {
        if (!lines[i].trim()) continue;
        lines[i] = allCommented
          ? lines[i].replace(/^(\s*)\/\/\s?/, '$1')
          : lines[i].replace(/^(\s*)/, '$1// ');
      }
      var nextVal = lines.join('\n');
      var off = 0;
      for (var k = 0; k < s; k++) off += lines[k].length + 1;
      textarea.value = nextVal;
      textarea.setSelectionRange(off, off);
      visualHeadOffset = off;
      refreshAll(true);
      onChangeCb(nextVal);
    }

    // =========================================================================
    // Vim Engine Host Binding
    // =========================================================================
    var lastVimState = { enabled: vimEnabled, mode: 'normal', pending: '', message: '', searchQuery: '' };

    function notifyVimMessage(msg) {
      lastVimState = Object.assign({}, lastVimState, { message: msg || '' });
      onVimStateCb(lastVimState);
    }

    var vimEngine = VimLib ? VimLib.create({
      getValue: function () { return textarea.value; },
      getCursor: function () {
        var m = vimEngine ? vimEngine.getMode() : 'normal';
        if ((m === 'visual' || m === 'visual-line') && visualHeadOffset >= 0) return visualHeadOffset;
        return textarea.selectionStart || 0;
      },
      getSelection: function () {
        return { start: textarea.selectionStart || 0, end: textarea.selectionEnd || 0 };
      },
      isReadOnly: function () { return readOnly; },
      setCursor: function (off) {
        var p = Math.max(0, Math.min(textarea.value.length, off));
        textarea.setSelectionRange(p, p);
        visualHeadOffset = p;
        ensureCursorVisible(p);
        updateCursorStatus();
      },
      setSelection: function (start, end, head) {
        var len = textarea.value.length;
        var s = Math.max(0, Math.min(len, start));
        var e = Math.max(s, Math.min(len, end));
        textarea.setSelectionRange(s, e);
        visualHeadOffset = head !== undefined ? head : s;
        ensureCursorVisible(visualHeadOffset);
        updateCursorStatus();
      },
      applyEdit: function (newVal, nextCursor, editOpts) {
        pushUndoSnapshot();
        textarea.value = newVal;
        var eo = editOpts || {};
        var s = eo.selStart !== undefined ? eo.selStart : nextCursor;
        var e = eo.selEnd !== undefined ? eo.selEnd : nextCursor;
        var head = eo.visualHead !== undefined ? eo.visualHead : nextCursor;
        textarea.setSelectionRange(s, e);
        visualHeadOffset = head;
        refreshAll(true);
        ensureCursorVisible(head);
        onChangeCb(newVal);
      },
      undo: performUndo,
      redo: performRedo,
      beginInsertSession: function () {
        insertSessionSnapshot = {
          value: textarea.value,
          start: textarea.selectionStart || 0,
          end: textarea.selectionEnd || 0
        };
      },
      endInsertSession: function () {
        if (insertSessionSnapshot && insertSessionSnapshot.value !== textarea.value) {
          pushUndoSnapshot(insertSessionSnapshot);
        }
        insertSessionSnapshot = null;
        hideSuggest();
      },
      showHover: showHover,
      hideHover: hideHover,
      goToDefinition: triggerGoToDefinition,
      jumpBack: function () { onJumpBackCb(); },
      jumpForward: function () { onJumpForwardCb(); },
      startRename: openRenamePopup,
      toggleWrap: function () {
        setWrap(!wrapEnabled);
        notifyVimMessage('Wrap line mode: ' + (wrapEnabled ? 'ON' : 'OFF'));
      },
      setWrap: function (b) { setWrap(!!b); },
      toggleRelativeNumbers: function (b) {
        relativeNumbers = (b === undefined) ? !relativeNumbers : !!b;
        renderGutter();
      },
      toggleLineComment: toggleLineCommentRange,
      switchTabDelta: function (delta) { onSwitchTabDeltaCb(delta); },
      closeCurrentTempTab: function () { onCloseTempTabCb(); },
      saveAndCompile: function () {
        onCompileShortcut();
        onSaveShortcut();
      },
      gotoDiagnostic: function (dir) {
        var errs = Array.from(errorLines).sort(function (a, b) { return a - b; });
        if (errs.length === 0) { notifyVimMessage('No error lines in buffer'); return; }
        var target = null;
        if (dir > 0) target = errs.find(function (n) { return n > activeLine; }) || errs[0];
        else {
          for (var i = errs.length - 1; i >= 0; i--) {
            if (errs[i] < activeLine) { target = errs[i]; break; }
          }
          if (target === null) target = errs[errs.length - 1];
        }
        jumpToLine(target, 1);
        notifyVimMessage('Diagnostic line ' + target);
      },
      scrollLines: function (deltaLines) {
        textarea.scrollTop = Math.max(0, textarea.scrollTop + deltaLines * LINE_HEIGHT);
        syncScroll();
      },
      scrollToAlign: function (align) {
        var c = measureCharCoords(textarea.selectionStart || 0);
        var viewH = textarea.clientHeight || 300;
        if (align === 'center') textarea.scrollTop = Math.max(0, c.rawTop - viewH * 0.45);
        else if (align === 'top') textarea.scrollTop = Math.max(0, c.rawTop - LINE_HEIGHT);
        else if (align === 'bottom') textarea.scrollTop = Math.max(0, c.rawTop - viewH + LINE_HEIGHT * 2);
        syncScroll();
      },
      openCommandBar: openCommandBar,
      setSearchHighlights: function (matches, activeIdx) {
        searchHighlights.matches = matches || [];
        searchHighlights.activeIdx = activeIdx !== undefined ? activeIdx : -1;
        renderHighlight();
      },
      flashYank: function (start, end) {
        yankFlashRange = { start: start, end: end };
        renderHighlight();
        if (yankFlashTimer) clearTimeout(yankFlashTimer);
        yankFlashTimer = setTimeout(function () {
          yankFlashRange = null;
          renderHighlight();
        }, 180);
      },
      copyToClipboard: function (txt) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(function () {});
        }
      },
      onStateChange: function (st) {
        lastVimState = st;
        updateVimVisuals();
        onVimStateCb(st);
      }
    }) : null;

    if (vimEngine) vimEngine.setEnabled(vimEnabled);

    // =========================================================================
    // Public API Methods
    // =========================================================================
    function getValue() { return textarea.value; }

    function setValue(val, silent) {
      var str = String(val || '');
      if (textarea.value !== str) {
        textarea.value = str;
        textarea.setSelectionRange(0, 0);
        textarea.scrollTop = 0;
        textarea.scrollLeft = 0;
        visualHeadOffset = 0;
      }
      hideSuggest();
      hideHover();
      closeRenamePopup(false);
      if (vimEngine && vimEnabled) vimEngine.setMode('normal', '');
      refreshAll(true);
      if (!silent) onChangeCb(str);
    }

    function setMode(newLang, isReadOnly, newBufferId) {
      lang = newLang || 'effect';
      readOnly = !!isReadOnly;
      if (newBufferId) bufferId = newBufferId;
      textarea.readOnly = readOnly;
      mountEl.classList.toggle('ce-readonly', readOnly);
      hideSuggest();
      hideHover();
      closeRenamePopup(false);
      if (vimEngine && vimEnabled && readOnly && vimEngine.getMode() === 'insert') {
        vimEngine.setMode('normal', '');
      }
      refreshAll(true);
    }

    function setTheme(newTheme) {
      theme = newTheme || 'one-dark';
      THEMES.forEach(function (t) { mountEl.classList.remove('theme-' + t.id); });
      mountEl.classList.add('theme-' + theme);
      try { localStorage.setItem('shaderPreviewEditorTheme', theme); } catch (_) {}
    }

    function getTheme() { return theme; }

    function setWrap(val) {
      wrapEnabled = !!val;
      mountEl.classList.toggle('ce-wrap', wrapEnabled);
      textarea.setAttribute('wrap', wrapEnabled ? 'soft' : 'off');
      if (wrapEnabled) textarea.scrollLeft = 0;
      try { localStorage.setItem('shaderPreviewEditorWrap', wrapEnabled ? '1' : '0'); } catch (_) {}
      refreshAll(true);
      onWrapChangeCb(wrapEnabled);
    }

    function getWrap() { return wrapEnabled; }

    function setVimEnabled(val) {
      vimEnabled = !!val;
      try { localStorage.setItem('shaderPreviewEditorVim', vimEnabled ? '1' : '0'); } catch (_) {}
      if (vimEngine) vimEngine.setEnabled(vimEnabled);
      renderGutter();
      updateVimVisuals();
    }

    function getVimEnabled() { return vimEnabled; }

    function setErrorLines(linesArr) {
      errorLines = new Set((linesArr || []).filter(function (n) { return n > 0; }));
      renderGutter();
    }

    function jumpToLine(lineNum, colNum) {
      var targetLine = Math.max(1, parseInt(lineNum, 10) || 1);
      var targetCol = Math.max(1, parseInt(colNum, 10) || 1);
      var lines = textarea.value.split('\n');
      var clampedLine = Math.min(targetLine, lines.length);
      var offset = 0;
      for (var i = 0; i < clampedLine - 1; i++) {
        offset += lines[i].length + 1;
      }
      var lineText = lines[clampedLine - 1] || '';
      var colOff = Math.min(lineText.length, targetCol - 1);
      var finalOff = offset + colOff;

      textarea.focus();
      if (vimEnabled) {
        if (vimEngine) vimEngine.setMode('normal', '');
        textarea.setSelectionRange(finalOff, finalOff);
        visualHeadOffset = finalOff;
      } else {
        textarea.setSelectionRange(offset, offset + lineText.length);
      }

      if (wrapEnabled && gutterEl.children[clampedLine - 1]) {
        textarea.scrollTop = Math.max(0, gutterEl.children[clampedLine - 1].offsetTop - LINE_HEIGHT * 4);
      } else {
        textarea.scrollTop = Math.max(0, (clampedLine - 5) * LINE_HEIGHT);
      }
      syncScroll();
      updateCursorStatus();
    }

    function restorePosition(offset, scrollTop) {
      var p = Math.max(0, Math.min(textarea.value.length, offset || 0));
      textarea.focus();
      textarea.setSelectionRange(p, p);
      visualHeadOffset = p;
      if (typeof scrollTop === 'number') textarea.scrollTop = scrollTop;
      syncScroll();
      updateCursorStatus();
    }

    // Apply initial wrap class
    mountEl.classList.toggle('ce-wrap', wrapEnabled);

    // ResizeObserver keeps wrap widths & wrapped gutter line heights in sync when panels resize
    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        syncLayoutMetrics();
        if (wrapEnabled) renderGutter();
        updateVimVisuals();
      });
      ro.observe(stageEl);
    }

    // =========================================================================
    // Event Listeners
    // =========================================================================
    textarea.addEventListener('scroll', syncScroll);

    textarea.addEventListener('beforeinput', function (e) {
      // Safety net: block stray IME/paste edits while in Vim Normal/Visual mode
      if (vimEnabled && vimEngine && vimEngine.getMode() !== 'insert') {
        e.preventDefault();
      }
    });

    textarea.addEventListener('input', function () {
      renderHighlight();
      var newCount = Math.max(1, textarea.value.split('\n').length);
      if (wrapEnabled || newCount !== lastLineCount) renderGutter();
      updateCursorStatus();
      triggerSuggest(false);
      onChangeCb(textarea.value);
    });

    textarea.addEventListener('mousedown', function () {
      hideHover();
      hideSuggest();
    });

    textarea.addEventListener('click', function () {
      hideSuggest();
      if (vimEnabled && vimEngine && vimEngine.getMode() !== 'insert') {
        // Mouse drag selection enters visual mode; single click returns to normal
        if (textarea.selectionStart !== textarea.selectionEnd) {
          visualHeadOffset = textarea.selectionEnd - 1;
        } else {
          if (vimEngine.getMode() !== 'normal') vimEngine.setMode('normal', '');
          visualHeadOffset = textarea.selectionStart || 0;
        }
      }
      updateCursorStatus();
    });

    textarea.addEventListener('keyup', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].indexOf(e.key) >= 0) {
        hideSuggest();
        updateCursorStatus();
      } else if (!suggestState.open && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        updateCursorStatus();
      }
    });

    textarea.addEventListener('blur', function () {
      setTimeout(function () {
        if (!popupEl.contains(document.activeElement)) hideSuggest();
      }, 120);
    });

    textarea.addEventListener('keydown', function (e) {
      // Ctrl+Space -> manual IntelliSense trigger (switches to Insert if in Vim Normal? Or triggers in Insert / non-Vim)
      if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
        e.preventDefault();
        if (vimEnabled && vimEngine && vimEngine.getMode() !== 'insert' && !readOnly) {
          vimEngine.setMode('insert');
        }
        updateCursorStatus();
        triggerSuggest(true);
        return;
      }

      // Ctrl+Enter -> Compile immediately
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        hideSuggest();
        onCompileShortcut();
        return;
      }

      // Autocomplete navigation when popup open (includes user's cmp.lua <C-j>/<C-k>/<C-y>)
      if (suggestState.open) {
        if (e.key === 'ArrowDown' || (e.ctrlKey && e.key.toLowerCase() === 'j')) {
          e.preventDefault();
          suggestState.selectedIdx = (suggestState.selectedIdx + 1) % suggestState.items.length;
          renderSuggestPopup();
          return;
        }
        if (e.key === 'ArrowUp' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
          e.preventDefault();
          suggestState.selectedIdx = (suggestState.selectedIdx - 1 + suggestState.items.length) % suggestState.items.length;
          renderSuggestPopup();
          return;
        }
        if (e.key === 'Tab' || e.key === 'Enter' || (e.ctrlKey && e.key.toLowerCase() === 'y')) {
          e.preventDefault();
          acceptSuggestion();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          hideSuggest();
          return;
        }
      }

      // Delegate to Vim Engine when Vim mode is ON
      if (vimEnabled && vimEngine) {
        var consumed = vimEngine.handleKeyDown(e);
        if (consumed) {
          e.preventDefault();
          return;
        }
      } else {
        // Non-Vim convenience shortcuts: F2 rename, F12 go-to-def, Alt+K hover, Ctrl+Up/Down move line, Ctrl+Z/Y undo/redo
        if (e.key === 'Escape' && hoverOpen) {
          e.preventDefault();
          hideHover();
          return;
        }
        if (e.key === 'F2') {
          e.preventDefault();
          openRenamePopup();
          return;
        }
        if (e.key === 'F12') {
          e.preventDefault();
          triggerGoToDefinition();
          return;
        }
        if (e.altKey && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          showHover();
          return;
        }
        if ((e.ctrlKey || e.altKey) && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !readOnly) {
          e.preventDefault();
          var dir = e.key === 'ArrowUp' ? -1 : 1;
          var text = textarea.value;
          var cur = textarea.selectionStart || 0;
          var lines = text.split('\n');
          var lnIdx = text.slice(0, cur).split('\n').length - 1;
          var targetIdx = lnIdx + dir;
          if (targetIdx >= 0 && targetIdx < lines.length) {
            pushUndoSnapshot();
            var col = cur - (text.lastIndexOf('\n', cur - 1) + 1);
            var tmp = lines[lnIdx];
            lines[lnIdx] = lines[targetIdx];
            lines[targetIdx] = tmp;
            var nextText = lines.join('\n');
            var nextOff = 0;
            for (var k = 0; k < targetIdx; k++) nextOff += lines[k].length + 1;
            nextOff += Math.min(lines[targetIdx].length, col);
            textarea.value = nextText;
            textarea.setSelectionRange(nextOff, nextOff);
            refreshAll(true);
            onChangeCb(nextText);
          }
          return;
        }
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !readOnly) {
          if (performUndo()) { e.preventDefault(); return; }
        }
        if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')) && !readOnly) {
          if (performRedo()) { e.preventDefault(); return; }
        }
      }

      if (readOnly) return;

      // Tab / Shift+Tab 2-space indent (Insert mode or Non-Vim)
      if (e.key === 'Tab') {
        e.preventDefault();
        pushUndoSnapshot();
        var s = textarea.selectionStart;
        var en = textarea.selectionEnd;
        var v = textarea.value;
        if (s === en && !e.shiftKey) {
          textarea.value = v.slice(0, s) + '  ' + v.slice(en);
          textarea.setSelectionRange(s + 2, s + 2);
        } else {
          var ls = v.lastIndexOf('\n', s - 1) + 1;
          var block = v.slice(ls, en);
          var lines2 = block.split('\n');
          var delta = 0;
          var mod = lines2.map(function (ln) {
            if (e.shiftKey) {
              if (ln.startsWith('  ')) { delta -= 2; return ln.slice(2); }
              if (ln.startsWith(' ')) { delta -= 1; return ln.slice(1); }
              return ln;
            }
            delta += 2;
            return '  ' + ln;
          }).join('\n');
          textarea.value = v.slice(0, ls) + mod + v.slice(en);
          textarea.setSelectionRange(ls, en + delta);
        }
        refreshAll(true);
        onChangeCb(textarea.value);
        return;
      }

      // Auto-indent on Enter
      if (e.key === 'Enter') {
        e.preventDefault();
        var pos = textarea.selectionStart;
        var endPos = textarea.selectionEnd;
        var val = textarea.value;
        var lineSt = val.lastIndexOf('\n', pos - 1) + 1;
        var curLine = val.slice(lineSt, pos);
        var indentMatch = curLine.match(/^[ \t]*/);
        var baseIndent = indentMatch ? indentMatch[0] : '';
        var extraIndent = /[\{\:\[]\s*$/.test(curLine.trim()) ? '  ' : '';
        var insertion = '\n' + baseIndent + extraIndent;
        textarea.value = val.slice(0, pos) + insertion + val.slice(endPos);
        var nextPos = pos + insertion.length;
        textarea.setSelectionRange(nextPos, nextPos);
        refreshAll(true);
        onChangeCb(textarea.value);
        return;
      }

      // Ctrl+/ toggle // comment
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        var cv = textarea.value;
        var sl = cv.slice(0, textarea.selectionStart).split('\n').length - 1;
        var el = cv.slice(0, textarea.selectionEnd).split('\n').length - 1;
        toggleLineCommentRange(sl, el);
      }
    });

    return {
      getValue: getValue,
      setValue: setValue,
      setMode: setMode,
      setTheme: setTheme,
      getTheme: getTheme,
      setWrap: setWrap,
      getWrap: getWrap,
      toggleWrap: function () { setWrap(!wrapEnabled); return wrapEnabled; },
      setVimEnabled: setVimEnabled,
      getVimEnabled: getVimEnabled,
      toggleVim: function () { setVimEnabled(!vimEnabled); return vimEnabled; },
      getVimState: function () { return Object.assign({}, lastVimState); },
      setErrorLines: setErrorLines,
      jumpToLine: jumpToLine,
      restorePosition: restorePosition,
      showHover: showHover,
      hideHover: hideHover,
      triggerGoToDefinition: triggerGoToDefinition,
      openRenamePopup: openRenamePopup,
      getCursorOffset: function () { return textarea.selectionStart || 0; },
      getScrollTop: function () { return textarea.scrollTop; },
      focus: function () { textarea.focus(); },
      getThemes: function () { return THEMES.slice(); }
    };
  }

  global.ShaderCodeEditor = {
    create: createCodeEditor,
    THEMES: THEMES,
    applyRangeMarksToHtml: applyRangeMarksToHtml
  };
}(typeof self !== 'undefined' ? self : this));
