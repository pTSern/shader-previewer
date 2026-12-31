/**
 * ShaderVimEngine — Zero-Dependency Vim Modal Editing State Machine
 * Tailored for Cocos Creator 2.4 Shader Preview + User's Neovim Config (`AppData\Local\nvim`).
 *
 * Works in Browser (window.ShaderVimEngine) and Node.js (module.exports).
 *
 * Key Highlights:
 *  - Modes: normal, insert, visual, visual-line, replace
 *  - Motions & counts: h/j/k/l, w/W/b/B/e/E, 0/^/$/_, gg/G, {/}, %, f/F/t/T/;/,, <C-d>/<C-u>/<C-f>/<C-b>, zz/zt/zb
 *  - Operators & text objects: d/c/y/>/< with motions, line-doubling (dd/cc/yy/>>/<</), i/a + w/W/"/'/`/(/{/[/<
 *  - Neovim user bindings (Leader = Space):
 *      [n] K / <Space>ch       -> Floating hover code description
 *      [n] gd                  -> Go to definition (in-file or readonly virtual chunk tab like <cc-global>)
 *      [n] gb / <C-o> / <C-i>  -> Jump history back / forward
 *      [n] <Space>rn / <Space>ri -> Quick rename symbol in file
 *      [n/v] <C-k> / <C-j>     -> Move/swap current line(s) up / down
 *      [n/i] <C-Up> / <C-Down> -> Move current line up / down
 *      [n] <Space><Space>w     -> Toggle Wrap Line mode
 *      [n] <Space>w            -> Compile & Save
 *      [n/v] <C-/>             -> Toggle // line comment
 *      [n] <Space>//           -> Insert /** *\/ block comment
 *      [n] <Space>nh           -> Clear search highlight (:noh)
 *      [n] <Space>sn/sN/sp/sP  -> Search word under cursor fwd/bwd
 *      [n] <Space>ve / vy / o  -> Visual to EOL / yank line to clipboard / smart open line
 *      [n] <Space><Space> - _ [ ] ' < > -> Wrap word/WORD with delimiter
 *      [n] <Tab>j / k / c / d  -> Prev / Next / Close buffer tab
 *      [n] [d / ]d             -> Prev / Next compile error line
 *      [n] / ? n N * # :       -> Search & Ex commands (:w, :q, :bd, :noh, :set wrap/rnu, :N, :%s/a/b/g)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShaderVimEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function isWordChar(ch) { return /[A-Za-z0-9_]/.test(ch || ''); }
  function isSpaceChar(ch) { return ch === ' ' || ch === '\t'; }
  function isBlankOrNewline(ch) { return !ch || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r'; }

  function charClass(ch) {
    if (!ch || ch === '\n') return 0;
    if (isSpaceChar(ch)) return 1;
    if (isWordChar(ch)) return 2;
    return 3;
  }

  function getLineBounds(text, offset) {
    var pos = Math.max(0, Math.min(text.length, offset));
    var start = text.lastIndexOf('\n', pos - 1) + 1;
    var end = text.indexOf('\n', pos);
    if (end < 0) end = text.length;
    return { start: start, end: end };
  }

  function getLineIndex(text, offset) {
    var pos = Math.max(0, Math.min(text.length, offset));
    var idx = 0;
    for (var i = 0; i < pos; i++) {
      if (text[i] === '\n') idx++;
    }
    return idx;
  }

  function getOffsetAtLineCol(text, lineIdx, col) {
    var lines = text.split('\n');
    var targetLine = Math.max(0, Math.min(lines.length - 1, lineIdx));
    var off = 0;
    for (var i = 0; i < targetLine; i++) off += lines[i].length + 1;
    var maxCol = lines[targetLine].length;
    var c = Math.max(0, Math.min(maxCol, col || 0));
    return off + c;
  }

  function clampNormalCursor(text, offset) {
    if (!text.length) return 0;
    var pos = Math.max(0, Math.min(text.length, offset));
    var b = getLineBounds(text, pos);
    if (b.end === b.start) return b.start;
    if (pos >= b.end) return b.end - 1;
    return pos;
  }

  function firstNonBlankOnLine(text, offset) {
    var b = getLineBounds(text, offset);
    var i = b.start;
    while (i < b.end && isSpaceChar(text[i])) i++;
    return i < b.end ? i : b.start;
  }

  function findNextWordStart(text, pos, bigWord, forOperator) {
    var n = text.length;
    var i = pos;
    if (i >= n) return forOperator ? n : Math.max(0, n - 1);
    var startLineEnd = getLineBounds(text, pos).end;
    if (bigWord) {
      while (i < n && !isBlankOrNewline(text[i])) i++;
    } else {
      var cls = charClass(text[i]);
      if (cls === 0) { i++; }
      else if (cls === 2 || cls === 3) {
        while (i < n && charClass(text[i]) === cls) i++;
      }
    }
    if (forOperator) {
      // Vim operator-w stops at end of line instead of swallowing the newline & next line indent
      while (i < startLineEnd && isSpaceChar(text[i])) i++;
      return i;
    }
    while (i < n && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n')) {
      if (text[i] === '\n' && text[i + 1] === '\n') { i++; break; }
      i++;
    }
    return Math.min(i, Math.max(0, n - 1));
  }

  function findNextWordEnd(text, pos, bigWord) {
    var n = text.length;
    var i = pos + 1;
    while (i < n && isBlankOrNewline(text[i])) i++;
    if (i >= n) return Math.max(0, n - 1);
    if (bigWord) {
      while (i + 1 < n && !isBlankOrNewline(text[i + 1])) i++;
    } else {
      var cls = charClass(text[i]);
      while (i + 1 < n && charClass(text[i + 1]) === cls) i++;
    }
    return i;
  }

  function findPrevWordStart(text, pos, bigWord) {
    var i = pos - 1;
    while (i > 0 && isBlankOrNewline(text[i])) i--;
    if (i <= 0) return 0;
    if (bigWord) {
      while (i > 0 && !isBlankOrNewline(text[i - 1])) i--;
    } else {
      var cls = charClass(text[i]);
      while (i > 0 && charClass(text[i - 1]) === cls) i--;
    }
    return i;
  }

  function findMatchingBracket(text, pos) {
    var pairs = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' };
    var opens = '([{';
    var b = getLineBounds(text, pos);
    var i = pos;
    while (i < b.end && !pairs[text[i]]) i++;
    if (i >= b.end) return pos;
    var ch = text[i];
    var target = pairs[ch];
    var dir = opens.indexOf(ch) >= 0 ? 1 : -1;
    var depth = 0;
    for (var k = i; k >= 0 && k < text.length; k += dir) {
      if (text[k] === ch) depth++;
      else if (text[k] === target) {
        depth--;
        if (depth === 0) return k;
      }
    }
    return pos;
  }

  function findParagraphBoundary(text, pos, dir) {
    var lines = text.split('\n');
    var cur = getLineIndex(text, pos);
    var i = cur + dir;
    while (i >= 0 && i < lines.length && lines[i].trim() === '') i += dir;
    while (i >= 0 && i < lines.length && lines[i].trim() !== '') i += dir;
    if (i < 0) return 0;
    if (i >= lines.length) return Math.max(0, text.length - 1);
    return getOffsetAtLineCol(text, i, 0);
  }

  function findCharOnLine(text, pos, targetCh, type, count) {
    var b = getLineBounds(text, pos);
    var fwd = (type === 'f' || type === 't');
    var till = (type === 't' || type === 'T');
    var hits = 0;
    var i = pos + (fwd ? 1 : -1);
    while (fwd ? i < b.end : i >= b.start) {
      if (text[i] === targetCh) {
        hits++;
        if (hits === count) {
          return till ? (fwd ? i - 1 : i + 1) : i;
        }
      }
      i += fwd ? 1 : -1;
    }
    return -1;
  }

  function getWordBoundsAt(text, pos, bigWord) {
    var n = text.length;
    if (!n) return { start: 0, end: 0 };
    var p = Math.max(0, Math.min(n - 1, pos));
    if (text[p] === '\n') return { start: p, end: p };
    var start = p;
    var end = p;
    if (bigWord) {
      if (isSpaceChar(text[p])) {
        while (start > 0 && isSpaceChar(text[start - 1])) start--;
        while (end < n && isSpaceChar(text[end])) end++;
      } else {
        while (start > 0 && !isBlankOrNewline(text[start - 1])) start--;
        while (end < n && !isBlankOrNewline(text[end])) end++;
      }
    } else {
      var cls = charClass(text[p]);
      while (start > 0 && charClass(text[start - 1]) === cls) start--;
      while (end < n && charClass(text[end]) === cls) end++;
    }
    return { start: start, end: end };
  }

  function getTextObjectRange(text, pos, around, objChar) {
    if (objChar === 'w' || objChar === 'W') {
      var wb = getWordBoundsAt(text, pos, objChar === 'W');
      if (around) {
        var e = wb.end;
        while (e < text.length && isSpaceChar(text[e])) e++;
        if (e > wb.end) return { start: wb.start, end: e };
        var s = wb.start;
        while (s > 0 && isSpaceChar(text[s - 1])) s--;
        return { start: s, end: wb.end };
      }
      return wb;
    }

    if (objChar === '"' || objChar === "'" || objChar === '`') {
      var b = getLineBounds(text, pos);
      var quotes = [];
      for (var i = b.start; i < b.end; i++) {
        if (text[i] === objChar && text[i - 1] !== '\\') quotes.push(i);
      }
      for (var q = 0; q + 1 < quotes.length; q += 2) {
        if (pos >= quotes[q] && pos <= quotes[q + 1]) {
          return around
            ? { start: quotes[q], end: quotes[q + 1] + 1 }
            : { start: quotes[q] + 1, end: quotes[q + 1] };
        }
      }
      // Fallback: next quote pair on line
      for (var q2 = 0; q2 + 1 < quotes.length; q2 += 2) {
        if (quotes[q2] > pos) {
          return around
            ? { start: quotes[q2], end: quotes[q2 + 1] + 1 }
            : { start: quotes[q2] + 1, end: quotes[q2 + 1] };
        }
      }
      return null;
    }

    var bracketMap = {
      '(': ['(', ')'], ')': ['(', ')'], 'b': ['(', ')'],
      '{': ['{', '}'], '}': ['{', '}'], 'B': ['{', '}'],
      '[': ['[', ']'], ']': ['[', ']'],
      '<': ['<', '>'], '>': ['<', '>']
    };
    var pair = bracketMap[objChar];
    if (pair) {
      var openCh = pair[0];
      var closeCh = pair[1];
      var depth = 0;
      var openIdx = -1;
      for (var l = pos; l >= 0; l--) {
        if (text[l] === closeCh && l !== pos) depth++;
        else if (text[l] === openCh) {
          if (depth === 0) { openIdx = l; break; }
          depth--;
        }
      }
      if (openIdx < 0) return null;
      depth = 0;
      var closeIdx = -1;
      for (var r = openIdx + 1; r < text.length; r++) {
        if (text[r] === openCh) depth++;
        else if (text[r] === closeCh) {
          if (depth === 0) { closeIdx = r; break; }
          depth--;
        }
      }
      if (closeIdx < 0) return null;
      return around
        ? { start: openIdx, end: closeIdx + 1 }
        : { start: openIdx + 1, end: closeIdx };
    }
    return null;
  }

  function escapeRegex(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function findSearchMatches(text, query, isRegex) {
    if (!query) return [];
    // smartcase (from user's generals.lua: ignorecase + smartcase)
    var hasUpper = /[A-Z]/.test(query);
    var flags = hasUpper ? 'g' : 'gi';
    var re;
    try {
      re = new RegExp(isRegex ? query : escapeRegex(query), flags);
    } catch (_) {
      try { re = new RegExp(escapeRegex(query), flags); } catch (_2) { return []; }
    }
    var out = [];
    var m;
    var guard = 0;
    while ((m = re.exec(text)) !== null && guard < 2000) {
      guard++;
      if (m[0].length === 0) { re.lastIndex++; continue; }
      out.push({ start: m.index, end: m.index + m[0].length });
    }
    return out;
  }

  function createVimEngine(host) {
    var mode = 'normal'; // 'normal' | 'insert' | 'visual' | 'visual-line' | 'replace'
    var enabled = false;
    var countStr = '';
    var pendingOp = '';        // 'd' | 'c' | 'y' | '>' | '<'
    var pendingPrefix = '';    // 'g' | 'z' | '[' | ']' | ' ' | ' r' | ' s' | ' v' | ' c' | ' n' | ' /' | '  ' | 'Tab' | 'f' | 'F' | 't' | 'T' | 'r' | 'ti' | 'ta'
    var visualAnchor = 0;
    var desiredCol = -1;
    var register = { text: '', linewise: false };
    var lastFind = null;       // { type, ch }
    var searchState = { query: '', dir: 1, isRegex: false, active: false, matches: [], activeIdx: -1 };
    var lastMessage = '';
    var lastChangeFn = null;   // for `.` repeat

    function notify(msg) {
      if (msg !== undefined) lastMessage = msg;
      if (host.onStateChange) {
        host.onStateChange({
          enabled: enabled,
          mode: mode,
          pending: formatPending(),
          message: lastMessage,
          searchQuery: searchState.active ? searchState.query : ''
        });
      }
    }

    function formatPending() {
      var parts = [];
      if (countStr) parts.push(countStr);
      if (pendingOp) parts.push(pendingOp);
      if (pendingPrefix) {
        parts.push(
          pendingPrefix
            .replace(/^  /, '<Space><Space>')
            .replace(/^ /, '<Space>')
            .replace(/^Tab/, '<Tab>')
            .replace(/^ti$/, 'i')
            .replace(/^ta$/, 'a')
        );
      }
      return parts.join('');
    }

    function clearPending() {
      countStr = '';
      pendingOp = '';
      pendingPrefix = '';
    }

    function consumeCount(fallback) {
      var n = parseInt(countStr, 10);
      countStr = '';
      return (!isNaN(n) && n > 0) ? n : (fallback || 1);
    }

    function setMode(nextMode, msg) {
      var prev = mode;
      mode = nextMode;
      if (prev === 'insert' && nextMode !== 'insert' && host.endInsertSession) {
        host.endInsertSession();
      }
      if (prev !== 'insert' && nextMode === 'insert' && host.beginInsertSession) {
        host.beginInsertSession();
      }
      clearPending();
      if (nextMode === 'normal') {
        var c = clampNormalCursor(host.getValue(), host.getCursor());
        host.setSelection(c, c);
      }
      notify(msg !== undefined ? msg : '');
    }

    function syncVisualSelection(headOffset) {
      var text = host.getValue();
      var head = Math.max(0, Math.min(Math.max(0, text.length - 1), headOffset));
      if (mode === 'visual-line') {
        var aBounds = getLineBounds(text, visualAnchor);
        var hBounds = getLineBounds(text, head);
        var s = Math.min(aBounds.start, hBounds.start);
        var e = Math.max(aBounds.end, hBounds.end);
        host.setSelection(s, e, head);
      } else {
        var start = Math.min(visualAnchor, head);
        var end = Math.min(text.length, Math.max(visualAnchor, head) + 1);
        host.setSelection(start, end, head);
      }
    }

    function getVisualRange() {
      var text = host.getValue();
      var sel = host.getSelection();
      if (mode === 'visual-line') {
        var sB = getLineBounds(text, sel.start);
        var ePos = sel.end > sel.start && text[sel.end - 1] === '\n' ? sel.end - 1 : sel.end;
        var eB = getLineBounds(text, Math.max(sel.start, ePos));
        return { start: sB.start, end: eB.end, linewise: true };
      }
      return { start: sel.start, end: sel.end, linewise: false };
    }

    function moveLines(startLineIdx, endLineIdx, delta) {
      if (host.isReadOnly()) {
        notify('Buffer is readonly');
        return null;
      }
      var text = host.getValue();
      var lines = text.split('\n');
      var s = Math.max(0, Math.min(lines.length - 1, startLineIdx));
      var e = Math.max(s, Math.min(lines.length - 1, endLineIdx));

      var actualDelta = delta;
      if (actualDelta < 0) actualDelta = -Math.min(-actualDelta, s);
      if (actualDelta > 0) actualDelta = Math.min(actualDelta, lines.length - 1 - e);
      if (actualDelta === 0) return null;

      var block = lines.splice(s, e - s + 1);
      var insertIdx = s + actualDelta;
      Array.prototype.splice.apply(lines, [insertIdx, 0].concat(block));

      return {
        newText: lines.join('\n'),
        newStartLine: insertIdx,
        newEndLine: insertIdx + block.length - 1,
        actualDelta: actualDelta
      };
    }

    function handleMoveCurrentLine(dir, count, keepInsert) {
      var text = host.getValue();
      var cur = host.getCursor();
      var curLine = getLineIndex(text, cur);
      var b = getLineBounds(text, cur);
      var col = cur - b.start;
      var res = moveLines(curLine, curLine, dir * count);
      if (!res) return;
      var nextCursor = getOffsetAtLineCol(res.newText, res.newStartLine, col);
      if (!keepInsert) nextCursor = clampNormalCursor(res.newText, nextCursor);
      host.applyEdit(res.newText, nextCursor);
      desiredCol = col;
      notify(dir < 0 ? 'Moved line up' : 'Moved line down');
    }

    function handleMoveVisualLines(dir, count) {
      var text = host.getValue();
      var sel = host.getSelection();
      var sLine = getLineIndex(text, sel.start);
      var endCheck = sel.end > sel.start && text[sel.end - 1] === '\n' ? sel.end - 1 : Math.max(sel.start, sel.end - 1);
      var eLine = getLineIndex(text, endCheck);
      var res = moveLines(sLine, eLine, dir * count);
      if (!res) return;
      var newStart = getOffsetAtLineCol(res.newText, res.newStartLine, 0);
      var newEndBounds = getLineBounds(res.newText, getOffsetAtLineCol(res.newText, res.newEndLine, 0));
      visualAnchor = newStart;
      host.applyEdit(res.newText, newEndBounds.start, { selStart: newStart, selEnd: newEndBounds.end, visualHead: newEndBounds.start });
      notify(dir < 0 ? 'Moved selection up' : 'Moved selection down');
    }

    function indentLineRange(startLine, endLine, dir) {
      if (host.isReadOnly()) { notify('Buffer is readonly'); return; }
      var text = host.getValue();
      var lines = text.split('\n');
      var s = Math.max(0, startLine);
      var e = Math.min(lines.length - 1, endLine);
      for (var i = s; i <= e; i++) {
        if (dir > 0) {
          lines[i] = '  ' + lines[i];
        } else {
          if (lines[i].startsWith('  ')) lines[i] = lines[i].slice(2);
          else if (lines[i].startsWith(' ') || lines[i].startsWith('\t')) lines[i] = lines[i].slice(1);
        }
      }
      var nextText = lines.join('\n');
      var nextCursor = firstNonBlankOnLine(nextText, getOffsetAtLineCol(nextText, s, 0));
      host.applyEdit(nextText, nextCursor);
    }

    function applyOperatorRange(op, start, end, linewise) {
      var text = host.getValue();
      var s = Math.max(0, Math.min(text.length, start));
      var e = Math.max(s, Math.min(text.length, end));

      if (op === '>' || op === '<') {
        var sl = getLineIndex(text, s);
        var el = getLineIndex(text, Math.max(s, e - (e > s && text[e - 1] === '\n' ? 1 : 0)));
        indentLineRange(sl, el, op === '>' ? 1 : -1);
        lastChangeFn = function () { indentLineRange(getLineIndex(host.getValue(), host.getCursor()), getLineIndex(host.getValue(), host.getCursor()) + (el - sl), op === '>' ? 1 : -1); };
        return;
      }

      if (op === 'y') {
        var yText = text.slice(s, e);
        register = { text: yText, linewise: !!linewise };
        if (host.copyToClipboard) host.copyToClipboard(yText);
        if (host.flashYank) host.flashYank(s, e);
        var lnCount = linewise ? (yText.replace(/\n$/, '').split('\n').length) : 0;
        notify(linewise ? (lnCount + (lnCount === 1 ? ' line yanked' : ' lines yanked')) : 'Yanked');
        host.setSelection(clampNormalCursor(text, s), clampNormalCursor(text, s));
        return;
      }

      if (host.isReadOnly()) {
        notify('Buffer is readonly');
        return;
      }

      if (op === 'd' || op === 'c') {
        var delStart = s;
        var delEnd = e;
        var cutText = text.slice(delStart, delEnd);
        if (linewise) {
          if (op === 'c') {
            // Preserve indentation on change line
            var indentMatch = text.slice(s, e).match(/^[ \t]*/);
            var indent = indentMatch ? indentMatch[0] : '';
            register = { text: cutText, linewise: true };
            if (host.copyToClipboard) host.copyToClipboard(cutText);
            var nextC = text.slice(0, s) + indent + text.slice(e);
            host.applyEdit(nextC, s + indent.length);
            setMode('insert');
            return;
          }
          // Include trailing or leading newline for full line deletion
          if (delEnd < text.length && text[delEnd] === '\n') delEnd++;
          else if (delStart > 0 && text[delStart - 1] === '\n') delStart--;
        }

        register = { text: cutText, linewise: !!linewise };
        if (host.copyToClipboard) host.copyToClipboard(cutText);
        var nextText = text.slice(0, delStart) + text.slice(delEnd);
        var nextPos = op === 'c' ? delStart : clampNormalCursor(nextText, delStart);
        host.applyEdit(nextText, nextPos);
        if (op === 'c') {
          setMode('insert');
        } else {
          notify(linewise ? 'Deleted line(s)' : '');
        }
      }
    }

    function pasteRegister(before, count) {
      if (host.isReadOnly()) { notify('Buffer is readonly'); return; }
      if (!register.text) return;
      var text = host.getValue();
      var pos = host.getCursor();
      var repeated = '';
      for (var i = 0; i < count; i++) {
        repeated += (i > 0 && register.linewise ? '\n' : '') + register.text;
      }

      if (register.linewise) {
        var b = getLineBounds(text, pos);
        var nextText, nextPos;
        if (before) {
          nextText = text.slice(0, b.start) + repeated + '\n' + text.slice(b.start);
          nextPos = firstNonBlankOnLine(nextText, b.start);
        } else {
          nextText = text.slice(0, b.end) + '\n' + repeated + text.slice(b.end);
          nextPos = firstNonBlankOnLine(nextText, b.end + 1);
        }
        host.applyEdit(nextText, nextPos);
      } else {
        var insAt = before ? pos : Math.min(text.length, pos + (text[pos] === '\n' || pos >= text.length ? 0 : 1));
        var nextT = text.slice(0, insAt) + repeated + text.slice(insAt);
        var nextC = clampNormalCursor(nextT, insAt + repeated.length - 1);
        host.applyEdit(nextT, nextC);
      }
    }

    function wrapWordUnderCursor(openStr, closeStr, bigWord) {
      if (host.isReadOnly()) { notify('Buffer is readonly'); return; }
      var text = host.getValue();
      var wb = getWordBoundsAt(text, host.getCursor(), bigWord);
      if (wb.end <= wb.start) return;
      var nextText = text.slice(0, wb.start) + openStr + text.slice(wb.start, wb.end) + closeStr + text.slice(wb.end);
      host.applyEdit(nextText, wb.start + openStr.length);
      notify('Wrapped with ' + openStr + '...' + closeStr);
    }

    function runSearch(query, dir, isRegex, highlight, jump) {
      var text = host.getValue();
      var matches = findSearchMatches(text, query, isRegex);
      searchState.query = query;
      searchState.dir = dir;
      searchState.isRegex = !!isRegex;
      searchState.active = !!highlight;
      searchState.matches = matches;

      if (matches.length === 0) {
        searchState.activeIdx = -1;
        if (host.setSearchHighlights) host.setSearchHighlights([], -1);
        notify('Pattern not found: ' + query);
        return;
      }

      var cur = host.getCursor();
      var idx = -1;
      if (dir >= 0) {
        for (var i = 0; i < matches.length; i++) {
          if (matches[i].start > cur) { idx = i; break; }
        }
        if (idx < 0) idx = 0;
      } else {
        for (var j = matches.length - 1; j >= 0; j--) {
          if (matches[j].start < cur) { idx = j; break; }
        }
        if (idx < 0) idx = matches.length - 1;
      }
      searchState.activeIdx = idx;
      if (host.setSearchHighlights) {
        host.setSearchHighlights(highlight ? matches : [], highlight ? idx : -1);
      }
      if (jump !== false) {
        var target = matches[idx].start;
        if (mode === 'visual' || mode === 'visual-line') syncVisualSelection(target);
        else host.setSelection(target, target);
      }
      notify((dir >= 0 ? '/' : '?') + query + ' [' + (idx + 1) + '/' + matches.length + ']');
    }

    function jumpSearch(stepDir) {
      if (!searchState.query) return;
      var text = host.getValue();
      var matches = findSearchMatches(text, searchState.query, searchState.isRegex);
      searchState.matches = matches;
      if (!matches.length) {
        notify('Pattern not found: ' + searchState.query);
        return;
      }
      var cur = host.getCursor();
      var effDir = searchState.dir * stepDir;
      var idx = -1;
      if (effDir >= 0) {
        for (var i = 0; i < matches.length; i++) {
          if (matches[i].start > cur) { idx = i; break; }
        }
        if (idx < 0) idx = 0;
      } else {
        for (var j = matches.length - 1; j >= 0; j--) {
          if (matches[j].start < cur) { idx = j; break; }
        }
        if (idx < 0) idx = matches.length - 1;
      }
      searchState.activeIdx = idx;
      if (host.setSearchHighlights) {
        host.setSearchHighlights(searchState.active ? matches : [], searchState.active ? idx : -1);
      }
      var target = matches[idx].start;
      if (mode === 'visual' || mode === 'visual-line') syncVisualSelection(target);
      else host.setSelection(target, target);
      notify('[' + (idx + 1) + '/' + matches.length + '] ' + searchState.query);
    }

    function clearSearchHighlight() {
      searchState.active = false;
      if (host.setSearchHighlights) host.setSearchHighlights([], -1);
      notify('Search highlight cleared');
    }

    function executeExCommand(rawCmd) {
      var cmd = String(rawCmd || '').trim();
      if (!cmd) { notify(''); return; }

      // :<number> -> jump to line
      if (/^\d+$/.test(cmd)) {
        var ln = Math.max(1, parseInt(cmd, 10));
        var off = firstNonBlankOnLine(host.getValue(), getOffsetAtLineCol(host.getValue(), ln - 1, 0));
        host.setSelection(off, off);
        notify('Line ' + ln);
        return;
      }

      if (cmd === 'w' || cmd === 'write') {
        if (host.saveAndCompile) host.saveAndCompile();
        notify('Compile & Save');
        return;
      }
      if (cmd === 'q' || cmd === 'q!' || cmd === 'bd' || cmd === 'bdelete') {
        if (host.closeCurrentTempTab) host.closeCurrentTempTab();
        return;
      }
      if (cmd === 'noh' || cmd === 'nohlsearch') {
        clearSearchHighlight();
        return;
      }
      if (cmd === 'set wrap' || cmd === 'se wrap') {
        if (host.setWrap) host.setWrap(true);
        notify('Wrap line mode: ON');
        return;
      }
      if (cmd === 'set nowrap' || cmd === 'se nowrap') {
        if (host.setWrap) host.setWrap(false);
        notify('Wrap line mode: OFF');
        return;
      }
      if (cmd === 'set wrap!' || cmd === 'se wrap!') {
        if (host.toggleWrap) host.toggleWrap();
        return;
      }
      if (cmd === 'set rnu' || cmd === 'set relativenumber') {
        if (host.toggleRelativeNumbers) host.toggleRelativeNumbers(true);
        notify('Relative numbers: ON');
        return;
      }
      if (cmd === 'set nornu' || cmd === 'set norelativenumber') {
        if (host.toggleRelativeNumbers) host.toggleRelativeNumbers(false);
        notify('Relative numbers: OFF');
        return;
      }

      // :%s/pattern/replacement/flags  (also supports empty pattern using last search!)
      var subM = cmd.match(/^(%|\.)?s\/([^/]*)\/([^/]*)(?:\/([gi]*))?$/);
      if (subM) {
        if (host.isReadOnly()) { notify('Buffer is readonly'); return; }
        var range = subM[1] || '.';
        var pat = subM[2] || searchState.query;
        var rep = subM[3] || '';
        var fl = subM[4] || '';
        if (!pat) { notify('No previous search pattern'); return; }
        var reFlags = (fl.indexOf('g') >= 0 ? 'g' : '') + (fl.indexOf('i') >= 0 ? 'i' : '');
        var re;
        try { re = new RegExp(pat, reFlags || 'g'); } catch (err) { notify('Invalid regex: ' + err.message); return; }

        var text = host.getValue();
        var countRep = 0;
        var nextText;
        if (range === '%') {
          nextText = text.replace(re, function () { countRep++; return rep; });
        } else {
          var lb = getLineBounds(text, host.getCursor());
          var lineReplaced = text.slice(lb.start, lb.end).replace(re, function () { countRep++; return rep; });
          nextText = text.slice(0, lb.start) + lineReplaced + text.slice(lb.end);
        }
        if (countRep > 0) {
          host.applyEdit(nextText, clampNormalCursor(nextText, host.getCursor()));
          notify(countRep + ' substitution(s)');
        } else {
          notify('Pattern not found: ' + pat);
        }
        return;
      }

      notify('Unknown command: :' + cmd);
    }

    function openLineAndInsert(above) {
      if (host.isReadOnly()) { notify('Buffer is readonly'); return; }
      var text = host.getValue();
      var pos = host.getCursor();
      var b = getLineBounds(text, pos);
      var curLine = text.slice(b.start, b.end);
      var indentMatch = curLine.match(/^[ \t]*/);
      var baseIndent = indentMatch ? indentMatch[0] : '';
      var extraIndent = (!above && /[\{\:\[]\s*$/.test(curLine.trim())) ? '  ' : '';
      var indent = baseIndent + extraIndent;
      var nextText, nextPos;
      if (above) {
        nextText = text.slice(0, b.start) + indent + '\n' + text.slice(b.start);
        nextPos = b.start + indent.length;
      } else {
        nextText = text.slice(0, b.end) + '\n' + indent + text.slice(b.end);
        nextPos = b.end + 1 + indent.length;
      }
      host.applyEdit(nextText, nextPos);
      setMode('insert');
    }

    function computeMotion(key, count, forOperator) {
      var text = host.getValue();
      var pos = host.getCursor();
      var b = getLineBounds(text, pos);
      var curLine = getLineIndex(text, pos);
      var col = pos - b.start;
      var target = pos;
      var inclusive = false;
      var linewise = false;

      if (key === 'h' || key === 'ArrowLeft') {
        target = Math.max(b.start, pos - count);
        desiredCol = target - b.start;
      } else if (key === 'l' || key === 'ArrowRight') {
        var maxR = forOperator ? b.end : Math.max(b.start, b.end - 1);
        target = Math.min(maxR, pos + count);
        desiredCol = target - b.start;
      } else if (key === 'j' || key === 'ArrowDown') {
        if (desiredCol < 0) desiredCol = col;
        target = getOffsetAtLineCol(text, curLine + count, desiredCol);
        if (!forOperator && mode === 'normal') target = clampNormalCursor(text, target);
        linewise = true;
      } else if (key === 'k' || key === 'ArrowUp') {
        if (desiredCol < 0) desiredCol = col;
        target = getOffsetAtLineCol(text, curLine - count, desiredCol);
        if (!forOperator && mode === 'normal') target = clampNormalCursor(text, target);
        linewise = true;
      } else if (key === 'w' || key === 'W') {
        if (forOperator && pendingOp === 'c' && !isSpaceChar(text[pos])) {
          // Vim `cw` acts like `ce` (preserves trailing whitespace)
          target = pos;
          for (var cw = 0; cw < count; cw++) target = findNextWordEnd(text, target, key === 'W');
          inclusive = true;
        } else {
          target = pos;
          for (var i = 0; i < count; i++) target = findNextWordStart(text, target, key === 'W', forOperator);
        }
        desiredCol = -1;
      } else if (key === 'e' || key === 'E') {
        target = pos;
        for (var j = 0; j < count; j++) target = findNextWordEnd(text, target, key === 'E');
        inclusive = true;
        desiredCol = -1;
      } else if (key === 'b' || key === 'B') {
        target = pos;
        for (var k = 0; k < count; k++) target = findPrevWordStart(text, target, key === 'B');
        desiredCol = -1;
      } else if (key === '0') {
        target = b.start;
        desiredCol = 0;
      } else if (key === '^' || key === '_') {
        target = firstNonBlankOnLine(text, pos);
        desiredCol = target - b.start;
      } else if (key === '$') {
        target = forOperator ? b.end : Math.max(b.start, b.end - 1);
        desiredCol = 1e6;
        inclusive = true;
      } else if (key === 'G') {
        var lines = text.split('\n');
        var lnIdx = countStr ? Math.max(0, Math.min(lines.length - 1, parseInt(countStr, 10) - 1)) : (lines.length - 1);
        countStr = '';
        target = firstNonBlankOnLine(text, getOffsetAtLineCol(text, lnIdx, 0));
        linewise = true;
        desiredCol = -1;
      } else if (key === '%') {
        target = findMatchingBracket(text, pos);
        inclusive = true;
        desiredCol = -1;
      } else if (key === '{') {
        target = pos;
        for (var p1 = 0; p1 < count; p1++) target = findParagraphBoundary(text, target, -1);
        linewise = true;
        desiredCol = -1;
      } else if (key === '}') {
        target = pos;
        for (var p2 = 0; p2 < count; p2++) target = findParagraphBoundary(text, target, 1);
        linewise = true;
        desiredCol = -1;
      } else {
        return null;
      }

      return { target: target, inclusive: inclusive, linewise: linewise };
    }

    function applyMotionOrOperator(motion) {
      var text = host.getValue();
      var pos = host.getCursor();

      if (pendingOp) {
        var op = pendingOp;
        pendingOp = '';
        if (motion.linewise) {
          var sL = getLineBounds(text, Math.min(pos, motion.target)).start;
          var eL = getLineBounds(text, Math.max(pos, motion.target)).end;
          applyOperatorRange(op, sL, eL, true);
        } else {
          var s = Math.min(pos, motion.target);
          var e = Math.max(pos, motion.target);
          if (motion.inclusive && e < text.length && text[e] !== '\n') e++;
          applyOperatorRange(op, s, e, false);
        }
        clearPending();
        notify();
        return;
      }

      if (mode === 'visual' || mode === 'visual-line') {
        syncVisualSelection(motion.target);
      } else {
        var c = clampNormalCursor(text, motion.target);
        host.setSelection(c, c);
      }
      clearPending();
      notify();
    }

    // =========================================================================
    // Main Keydown Entry Point
    // Returns `true` if Vim consumed the key event (caller should preventDefault)
    // =========================================================================
    function handleKeyDown(e) {
      if (!enabled) return false;

      var key = e.key;
      var ctrl = !!e.ctrlKey;
      var meta = !!e.metaKey;
      var alt = !!e.altKey;

      // Ignore bare modifier keys
      if (key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta') return false;
      // Let browser/app global shortcuts pass through: Ctrl+S, F5, F12, Ctrl+Shift+I
      if ((ctrl || meta) && key.toLowerCase() === 's') return false;
      if (key === 'F5' || key === 'F12' || (ctrl && e.shiftKey && key.toLowerCase() === 'i')) return false;

      // ======================== INSERT MODE ========================
      if (mode === 'insert') {
        if (key === 'Escape' || (ctrl && (key === '[' || key.toLowerCase() === 'c'))) {
          var cur = host.getCursor();
          var lb = getLineBounds(host.getValue(), cur);
          var backPos = cur > lb.start ? cur - 1 : cur;
          host.setSelection(backPos, backPos);
          setMode('normal', '');
          return true;
        }
        // User's key_mapping.lua: Insert <C-Up> / <C-Down> move current line staying in Insert
        if (ctrl && !alt && (key === 'ArrowUp' || key === 'ArrowDown')) {
          handleMoveCurrentLine(key === 'ArrowUp' ? -1 : 1, 1, true);
          return true;
        }
        return false; // Let normal textarea editing handle insert mode
      }

      // ======================== ESCAPE / CANCEL ========================
      if (key === 'Escape' || (ctrl && (key === '[' || key.toLowerCase() === 'c'))) {
        if (host.hideHover) host.hideHover();
        clearPending();
        if (mode !== 'normal') {
          setMode('normal', '');
        } else {
          notify('');
        }
        return true;
      }

      // Dismiss hover popup on any navigation/edit key (except K itself)
      if (host.hideHover && key !== 'K') {
        host.hideHover();
      }

      // ======================== CTRL SHORTCUTS (NORMAL & VISUAL) ========================
      if (ctrl && !alt && !meta) {
        var low = key.toLowerCase();
        // [n/v, <C-k>] & [n/v, <C-j>] & <C-Up>/<C-Down>: Move line(s) up / down
        if (low === 'k' || key === 'ArrowUp') {
          var cntUp = consumeCount(1);
          clearPending();
          if (mode === 'visual' || mode === 'visual-line') handleMoveVisualLines(-1, cntUp);
          else handleMoveCurrentLine(-1, cntUp, false);
          return true;
        }
        if (low === 'j' || key === 'ArrowDown') {
          var cntDn = consumeCount(1);
          clearPending();
          if (mode === 'visual' || mode === 'visual-line') handleMoveVisualLines(1, cntDn);
          else handleMoveCurrentLine(1, cntDn, false);
          return true;
        }
        // <C-r>: Redo
        if (low === 'r' && mode === 'normal') {
          clearPending();
          if (host.redo && host.redo()) notify('Redo');
          else notify('Already at newest change');
          return true;
        }
        // <C-o> / <C-i>: Jump list back / forward
        if (low === 'o' && mode === 'normal') {
          clearPending();
          if (host.jumpBack) host.jumpBack();
          return true;
        }
        if (low === 'i' && mode === 'normal') {
          clearPending();
          if (host.jumpForward) host.jumpForward();
          return true;
        }
        // <C-d> / <C-u> / <C-f> / <C-b>: Half / full page scroll
        if (low === 'd' || low === 'u' || low === 'f' || low === 'b') {
          var mult = (low === 'f' || low === 'b') ? 24 : 12;
          var sign = (low === 'd' || low === 'f') ? 1 : -1;
          var text = host.getValue();
          var curL = getLineIndex(text, host.getCursor());
          var nextOff = firstNonBlankOnLine(text, getOffsetAtLineCol(text, curL + sign * mult, 0));
          if (mode === 'visual' || mode === 'visual-line') syncVisualSelection(nextOff);
          else host.setSelection(nextOff, nextOff);
          if (host.scrollLines) host.scrollLines(sign * mult);
          clearPending();
          notify();
          return true;
        }
        // <C-/>: Toggle // comment (from user's key_mapping.lua)
        if (key === '/' || key === '_') {
          clearPending();
          var t = host.getValue();
          if (mode === 'visual' || mode === 'visual-line') {
            var vr = getVisualRange();
            if (host.toggleLineComment) host.toggleLineComment(getLineIndex(t, vr.start), getLineIndex(t, Math.max(vr.start, vr.end - 1)));
            setMode('normal');
          } else {
            var ln = getLineIndex(t, host.getCursor());
            if (host.toggleLineComment) host.toggleLineComment(ln, ln);
          }
          return true;
        }
        return false;
      }

      if (alt || meta) return false;

      // ======================== PENDING SINGLE-CHAR ARGUMENTS ========================
      if (pendingPrefix === 'r') {
        pendingPrefix = '';
        if (key.length === 1) {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var rCnt = consumeCount(1);
          var rText = host.getValue();
          var rPos = host.getCursor();
          var rB = getLineBounds(rText, rPos);
          var endIdx = Math.min(rB.end, rPos + rCnt);
          var repl = '';
          for (var ri = rPos; ri < endIdx; ri++) repl += key;
          if (repl.length > 0) {
            host.applyEdit(rText.slice(0, rPos) + repl + rText.slice(endIdx), Math.max(rPos, endIdx - 1));
          }
        }
        clearPending();
        notify();
        return true;
      }

      if (pendingPrefix === 'f' || pendingPrefix === 'F' || pendingPrefix === 't' || pendingPrefix === 'T') {
        var fType = pendingPrefix;
        pendingPrefix = '';
        if (key.length === 1) {
          var fCnt = consumeCount(1);
          lastFind = { type: fType, ch: key };
          var found = findCharOnLine(host.getValue(), host.getCursor(), key, fType, fCnt);
          if (found >= 0) {
            applyMotionOrOperator({ target: found, inclusive: (fType === 'f' || fType === 't'), linewise: false });
          } else {
            clearPending();
            notify();
          }
        } else {
          clearPending();
          notify();
        }
        return true;
      }

      // Text object second char (`i`/`a` after operator or in visual mode)
      if (pendingPrefix === 'ti' || pendingPrefix === 'ta') {
        var around = (pendingPrefix === 'ta');
        pendingPrefix = '';
        var rng = getTextObjectRange(host.getValue(), host.getCursor(), around, key);
        if (rng) {
          if (pendingOp) {
            var opObj = pendingOp;
            pendingOp = '';
            applyOperatorRange(opObj, rng.start, rng.end, false);
          } else if (mode === 'visual' || mode === 'visual-line') {
            visualAnchor = rng.start;
            host.setSelection(rng.start, rng.end, Math.max(rng.start, rng.end - 1));
          }
        }
        clearPending();
        notify();
        return true;
      }

      // ======================== MULTI-KEY PREFIXES ========================
      // Leader (` `) prefix from user's Neovim config
      if (pendingPrefix === ' ') {
        if (key === ' ') { pendingPrefix = '  '; notify(); return true; }
        if (key === 'r' || key === 's' || key === 'v' || key === 'c' || key === 'n' || key === '/') {
          pendingPrefix = ' ' + key;
          notify();
          return true;
        }
        clearPending();
        if (key === 'w') {
          if (host.saveAndCompile) host.saveAndCompile();
          notify('Compile & Save');
          return true;
        }
        if (key === 'o') {
          openLineAndInsert(false);
          return true;
        }
        notify();
        return true;
      }

      if (pendingPrefix === ' r') {
        clearPending();
        notify('');
        if (key === 'n' || key === 'i') {
          if (host.startRename) host.startRename();
          return true;
        }
        return true;
      }

      if (pendingPrefix === ' c') {
        clearPending();
        notify('');
        if (key === 'h') {
          if (host.showHover) host.showHover();
          return true;
        }
        return true;
      }

      if (pendingPrefix === ' n') {
        clearPending();
        if (key === 'h') {
          clearSearchHighlight();
          return true;
        }
        notify();
        return true;
      }

      if (pendingPrefix === ' /') {
        clearPending();
        notify('');
        if (key === '/') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var textC = host.getValue();
          var bC = getLineBounds(textC, host.getCursor());
          var indM = textC.slice(bC.start, bC.end).match(/^[ \t]*/);
          var ind = indM ? indM[0] : '';
          var block = ind + '/**\n' + ind + ' * \n' + ind + ' */\n';
          host.applyEdit(textC.slice(0, bC.start) + block + textC.slice(bC.start), bC.start + ind.length + 4 + ind.length + 3);
          setMode('insert');
          return true;
        }
        return true;
      }

      if (pendingPrefix === ' v') {
        clearPending();
        if (key === 'e') {
          // <Leader>ve -> visual select to end of line
          var vPos = host.getCursor();
          var vB = getLineBounds(host.getValue(), vPos);
          visualAnchor = vPos;
          mode = 'visual';
          syncVisualSelection(Math.max(vB.start, vB.end - 1));
          notify('-- VISUAL --');
          return true;
        }
        if (key === 'y') {
          // <Leader>vy -> yank line to clipboard
          var yB = getLineBounds(host.getValue(), host.getCursor());
          applyOperatorRange('y', yB.start, yB.end, true);
          return true;
        }
        notify();
        return true;
      }

      if (pendingPrefix === ' s') {
        clearPending();
        var wbS = getWordBoundsAt(host.getValue(), host.getCursor(), false);
        var wS = host.getValue().slice(wbS.start, wbS.end).trim();
        if (wS && (key === 'n' || key === 'N' || key === 'p' || key === 'P')) {
          var fwdS = (key === 'n' || key === 'N');
          var hlS = (key === 'n' || key === 'p');
          runSearch('\\b' + escapeRegex(wS) + '\\b', fwdS ? 1 : -1, true, hlS, true);
          return true;
        }
        notify();
        return true;
      }

      if (pendingPrefix === '  ') {
        clearPending();
        notify('');
        if (key === 'w') {
          if (host.toggleWrap) host.toggleWrap();
          return true;
        }
        if (key === '-') { wrapWordUnderCursor('_', '_', false); return true; }
        if (key === '_') { wrapWordUnderCursor('_', '_', true); return true; }
        if (key === '[') { wrapWordUnderCursor('[', ']', false); return true; }
        if (key === ']') { wrapWordUnderCursor('[', ']', true); return true; }
        if (key === "'") { wrapWordUnderCursor("'", "'", false); return true; }
        if (key === '<') { wrapWordUnderCursor('<', '>', false); return true; }
        if (key === '>') { wrapWordUnderCursor('<', '>', true); return true; }
        return true;
      }

      // `g` prefix: gd, gb, gg, gj, gk, g0, g$
      if (pendingPrefix === 'g') {
        pendingPrefix = '';
        if (key === 'd') {
          clearPending();
          notify('');
          if (host.goToDefinition) host.goToDefinition();
          return true;
        }
        if (key === 'b') {
          clearPending();
          notify('');
          if (host.jumpBack) host.jumpBack();
          return true;
        }
        if (key === 'g') {
          var gLine = countStr ? Math.max(0, parseInt(countStr, 10) - 1) : 0;
          countStr = '';
          var gOff = firstNonBlankOnLine(host.getValue(), getOffsetAtLineCol(host.getValue(), gLine, 0));
          applyMotionOrOperator({ target: gOff, inclusive: false, linewise: true });
          return true;
        }
        if (key === 'j' || key === 'k' || key === '0' || key === '$') {
          var mG = computeMotion(key, consumeCount(1), !!pendingOp);
          if (mG) applyMotionOrOperator(mG);
          return true;
        }
        clearPending();
        notify();
        return true;
      }

      // `Tab` prefix (from user's barbar.lua: <Tab>j prev tab, <Tab>k next tab, <Tab>c / d close temp tab)
      if (pendingPrefix === 'Tab') {
        clearPending();
        notify('');
        if (key === 'j') { if (host.switchTabDelta) host.switchTabDelta(-1); return true; }
        if (key === 'k') { if (host.switchTabDelta) host.switchTabDelta(1); return true; }
        if (key === 'c' || key === 'd') { if (host.closeCurrentTempTab) host.closeCurrentTempTab(); return true; }
        return true;
      }

      // `z` prefix: zz, zt, zb
      if (pendingPrefix === 'z') {
        clearPending();
        if (key === 'z' && host.scrollToAlign) host.scrollToAlign('center');
        else if (key === 't' && host.scrollToAlign) host.scrollToAlign('top');
        else if (key === 'b' && host.scrollToAlign) host.scrollToAlign('bottom');
        notify();
        return true;
      }

      // `[` / `]` diagnostics prefix: [d / ]d
      if (pendingPrefix === '[' || pendingPrefix === ']') {
        var dDir = pendingPrefix === ']' ? 1 : -1;
        clearPending();
        if (key === 'd' && host.gotoDiagnostic) host.gotoDiagnostic(dDir);
        notify();
        return true;
      }

      // ======================== VISUAL / V-LINE ACTIONS ========================
      if (mode === 'visual' || mode === 'visual-line') {
        if (key === 'v') {
          if (mode === 'visual') setMode('normal');
          else { mode = 'visual'; syncVisualSelection(host.getCursor()); notify('-- VISUAL --'); }
          return true;
        }
        if (key === 'V') {
          if (mode === 'visual-line') setMode('normal');
          else { mode = 'visual-line'; syncVisualSelection(host.getCursor()); notify('-- VISUAL LINE --'); }
          return true;
        }
        if (key === 'i' || key === 'a') {
          pendingPrefix = key === 'i' ? 'ti' : 'ta';
          notify();
          return true;
        }
        if (key === 'd' || key === 'x' || key === 'c' || key === 'y' || key === '>' || key === '<') {
          var vRange = getVisualRange();
          var vOp = key === 'x' ? 'd' : key;
          applyOperatorRange(vOp, vRange.start, vRange.end, vRange.linewise);
          if (vOp !== 'c') setMode('normal');
          return true;
        }
        if (key === '~') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); setMode('normal'); return true; }
          var tRange = getVisualRange();
          var tVal = host.getValue();
          var toggled = tVal.slice(tRange.start, tRange.end).replace(/[a-zA-Z]/g, function (ch) {
            return ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase();
          });
          host.applyEdit(tVal.slice(0, tRange.start) + toggled + tVal.slice(tRange.end), tRange.start);
          setMode('normal');
          return true;
        }
      }

      // ======================== NUMERIC COUNT PREFIX ========================
      if (/^[1-9]$/.test(key) || (key === '0' && countStr.length > 0)) {
        countStr += key;
        notify();
        return true;
      }

      // ======================== OPERATOR-PENDING LINE DOUBLE & TEXT OBJECTS ========================
      if (pendingOp) {
        if (key === pendingOp) {
          // dd, cc, yy, >>, <<
          var opDbl = pendingOp;
          var cntDbl = consumeCount(1);
          pendingOp = '';
          var dText = host.getValue();
          var startLn = getLineIndex(dText, host.getCursor());
          var endLn = Math.min(dText.split('\n').length - 1, startLn + cntDbl - 1);
          var sOff = getOffsetAtLineCol(dText, startLn, 0);
          var eOff = getLineBounds(dText, getOffsetAtLineCol(dText, endLn, 0)).end;
          applyOperatorRange(opDbl, sOff, eOff, true);
          if (opDbl !== 'c') {
            lastChangeFn = function () {
              var curT = host.getValue();
              var curL = getLineIndex(curT, host.getCursor());
              var curE = Math.min(curT.split('\n').length - 1, curL + cntDbl - 1);
              applyOperatorRange(opDbl, getOffsetAtLineCol(curT, curL, 0), getLineBounds(curT, getOffsetAtLineCol(curT, curE, 0)).end, true);
            };
          }
          return true;
        }
        if (key === 'i' || key === 'a') {
          pendingPrefix = key === 'i' ? 'ti' : 'ta';
          notify();
          return true;
        }
      }

      // ======================== PREFIX TRIGGERS ========================
      if (key === ' ' && mode === 'normal' && !pendingOp) {
        pendingPrefix = ' ';
        notify();
        return true;
      }
      if (key === 'Tab' && mode === 'normal' && !pendingOp) {
        pendingPrefix = 'Tab';
        notify();
        return true;
      }
      if (key === 'g' || key === 'z' || key === '[' || key === ']' || key === 'f' || key === 'F' || key === 't' || key === 'T') {
        pendingPrefix = key;
        notify();
        return true;
      }

      // ======================== MOTIONS ========================
      var mot = computeMotion(key, consumeCount(1), !!pendingOp);
      if (mot) {
        applyMotionOrOperator(mot);
        return true;
      }

      if (key === ';' || key === ',') {
        if (lastFind) {
          var flip = { f: 'F', F: 'f', t: 'T', T: 't' };
          var useType = key === ';' ? lastFind.type : flip[lastFind.type];
          var idxF = findCharOnLine(host.getValue(), host.getCursor(), lastFind.ch, useType, consumeCount(1));
          if (idxF >= 0) applyMotionOrOperator({ target: idxF, inclusive: (useType === 'f' || useType === 't'), linewise: false });
        }
        return true;
      }

      // ======================== NORMAL MODE COMMANDS ========================
      if (mode === 'normal') {
        // [n, K] (<S-k>): Show floating hover code description
        if (key === 'K') {
          clearPending();
          if (host.showHover) host.showHover();
          return true;
        }

        // Operators
        if (key === 'd' || key === 'c' || key === 'y' || key === '>' || key === '<') {
          pendingOp = key;
          notify();
          return true;
        }

        // Single-char shorthand operators: D, C, Y, x, X, s, S, r, ~, J
        if (key === 'D' || key === 'C' || key === 'Y') {
          var curP = host.getCursor();
          var curB = getLineBounds(host.getValue(), curP);
          if (key === 'Y') applyOperatorRange('y', curB.start, curB.end, true);
          else applyOperatorRange(key === 'D' ? 'd' : 'c', curP, curB.end, false);
          clearPending();
          return true;
        }

        if (key === 'x' || key === 'X') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var xCnt = consumeCount(1);
          var xVal = host.getValue();
          var xPos = host.getCursor();
          var xB = getLineBounds(xVal, xPos);
          var xS = key === 'x' ? xPos : Math.max(xB.start, xPos - xCnt);
          var xE = key === 'x' ? Math.min(xB.end, xPos + xCnt) : xPos;
          if (xE > xS) {
            applyOperatorRange('d', xS, xE, false);
            lastChangeFn = function () {
              var v2 = host.getValue();
              var p2 = host.getCursor();
              var b2 = getLineBounds(v2, p2);
              var s2 = key === 'x' ? p2 : Math.max(b2.start, p2 - xCnt);
              var e2 = key === 'x' ? Math.min(b2.end, p2 + xCnt) : p2;
              if (e2 > s2) applyOperatorRange('d', s2, e2, false);
            };
          }
          return true;
        }

        if (key === 's' || key === 'S') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var sVal = host.getValue();
          var sPos = host.getCursor();
          var sB = getLineBounds(sVal, sPos);
          if (key === 'S') applyOperatorRange('c', sB.start, sB.end, true);
          else applyOperatorRange('c', sPos, Math.min(sB.end, sPos + consumeCount(1)), false);
          return true;
        }

        if (key === 'r') {
          pendingPrefix = 'r';
          notify();
          return true;
        }

        if (key === '~') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var tVal2 = host.getValue();
          var tPos2 = host.getCursor();
          if (tPos2 < tVal2.length && tVal2[tPos2] !== '\n') {
            var ch = tVal2[tPos2];
            var swapped = ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase();
            var tB2 = getLineBounds(tVal2, tPos2);
            host.applyEdit(tVal2.slice(0, tPos2) + swapped + tVal2.slice(tPos2 + 1), Math.min(tB2.end - 1, tPos2 + 1));
          }
          return true;
        }

        if (key === 'J') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var jVal = host.getValue();
          var jB = getLineBounds(jVal, host.getCursor());
          if (jB.end < jVal.length) {
            var nextStart = jB.end + 1;
            var nextTrim = nextStart;
            while (nextTrim < jVal.length && isSpaceChar(jVal[nextTrim])) nextTrim++;
            var sep = (jB.end > jB.start && jVal[jB.end - 1] !== ' ') ? ' ' : '';
            host.applyEdit(jVal.slice(0, jB.end) + sep + jVal.slice(nextTrim), jB.end);
          }
          return true;
        }

        // Mode entries: i, I, a, A, o, O, v, V
        if (key === 'i') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          setMode('insert');
          return true;
        }
        if (key === 'I') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var iPos = firstNonBlankOnLine(host.getValue(), host.getCursor());
          host.setSelection(iPos, iPos);
          setMode('insert');
          return true;
        }
        if (key === 'a') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var aVal = host.getValue();
          var aPos = host.getCursor();
          var aB = getLineBounds(aVal, aPos);
          var nextA = aPos < aB.end ? aPos + 1 : aPos;
          host.setSelection(nextA, nextA);
          setMode('insert');
          return true;
        }
        if (key === 'A') {
          if (host.isReadOnly()) { notify('Buffer is readonly'); return true; }
          var aB2 = getLineBounds(host.getValue(), host.getCursor());
          host.setSelection(aB2.end, aB2.end);
          setMode('insert');
          return true;
        }
        if (key === 'o') { openLineAndInsert(false); return true; }
        if (key === 'O') { openLineAndInsert(true); return true; }

        if (key === 'v' || key === 'V') {
          visualAnchor = host.getCursor();
          mode = key === 'v' ? 'visual' : 'visual-line';
          syncVisualSelection(visualAnchor);
          notify(key === 'v' ? '-- VISUAL --' : '-- VISUAL LINE --');
          return true;
        }

        // Put, Undo, Repeat
        if (key === 'p' || key === 'P') {
          pasteRegister(key === 'P', consumeCount(1));
          return true;
        }
        if (key === 'u') {
          clearPending();
          if (host.undo && host.undo()) notify('Undo');
          else notify('Already at oldest change');
          return true;
        }
        if (key === '.') {
          clearPending();
          if (lastChangeFn) lastChangeFn();
          return true;
        }

        // Search & Ex command bar
        if (key === '/' || key === '?') {
          clearPending();
          var sDir = key === '/' ? 1 : -1;
          if (host.openCommandBar) {
            host.openCommandBar(key, '', function (q) {
              if (q) runSearch(q, sDir, true, true, true);
              else notify('');
            }, function (liveQ) {
              if (liveQ) runSearch(liveQ, sDir, true, true, false);
              else if (host.setSearchHighlights) host.setSearchHighlights([], -1);
            }, function () {
              notify('');
            });
          }
          return true;
        }
        if (key === 'n' || key === 'N') {
          clearPending();
          jumpSearch(key === 'n' ? 1 : -1);
          return true;
        }
        if (key === '*' || key === '#') {
          clearPending();
          var wb = getWordBoundsAt(host.getValue(), host.getCursor(), false);
          var w = host.getValue().slice(wb.start, wb.end).trim();
          if (w) runSearch('\\b' + escapeRegex(w) + '\\b', key === '*' ? 1 : -1, true, true, true);
          return true;
        }
        if (key === ':') {
          clearPending();
          if (host.openCommandBar) {
            host.openCommandBar(':', '', executeExCommand, null, function () { notify(''); });
          }
          return true;
        }
      }

      // Consume unhandled printable keys in non-insert modes so they don't mutate textarea
      if (key.length === 1 || key === 'Backspace' || key === 'Delete' || key === 'Enter' || key === 'Tab') {
        clearPending();
        notify();
        return true;
      }

      return false;
    }

    return {
      isEnabled: function () { return enabled; },
      setEnabled: function (val) {
        enabled = !!val;
        clearPending();
        mode = 'normal';
        if (!enabled && host.setSearchHighlights) host.setSearchHighlights([], -1);
        if (enabled) {
          var c = clampNormalCursor(host.getValue(), host.getCursor());
          host.setSelection(c, c);
        }
        notify(enabled ? 'Vim mode ON' : '');
      },
      getMode: function () { return mode; },
      setMode: setMode,
      isBlockCursorMode: function () { return enabled && mode !== 'insert'; },
      handleKeyDown: handleKeyDown,
      executeExCommand: executeExCommand,
      getRegister: function () { return Object.assign({}, register); },
      getSearchState: function () { return searchState; },
      clearSearchHighlight: clearSearchHighlight
    };
  }

  return {
    create: createVimEngine,
    getLineBounds: getLineBounds,
    getLineIndex: getLineIndex,
    getWordBoundsAt: getWordBoundsAt,
    getTextObjectRange: getTextObjectRange
  };
}));
