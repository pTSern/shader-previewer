/**
 * ShaderThumbnailBaker — Priority-Queued, Idle-Sliced Offscreen WebGL Preview Baker
 *
 * Pre-bakes live visual thumbnails for all workspace & built-in Cocos 2.4 shaders using
 * ONE lightweight 144x144 offscreen WebGL1 context so the dev's GPU/CPU never spikes:
 *  - Idle background queue processes 1 shader per yielded frame slice (~45ms gap)
 *  - Selecting / hovering / filtering promotes a shader to Priority 0 (front of queue)
 *  - Automatically pauses while user is actively interacting or typing in the code editor
 *  - Caches data URLs + compile OK/ERR status for instant Large-Icon grid rendering
 */
(function (global) {
  'use strict';

  var Compiler = global.CocosShaderCompiler;
  var RendererClass = global.ShaderWebGLRenderer;
  var BuiltinTex = global.ShaderBuiltinTextures;

  function createShaderBaker(opts) {
    var o = opts || {};
    var thumbSize = o.size || 144;
    var getCustomChunks = o.getCustomChunks || function () { return {}; };
    var onThumbnailReady = o.onThumbnailReady || function () {};
    var onProgress = o.onProgress || function () {};

    var offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = thumbSize;
    offscreenCanvas.height = thumbSize;
    // Keep exact backing dimensions cleanly decoupled from CSS layout
    offscreenCanvas.getBoundingClientRect = function () {
      return { width: thumbSize, height: thumbSize };
    };

    var renderer = null;
    try {
      renderer = new RendererClass(offscreenCanvas);
    } catch (_) {
      renderer = null;
    }

    // Cache pre-rendered built-in texture canvases (reused across all baked shaders)
    var cachedCanvases = {
      'hero-emblem': BuiltinTex.createCanvas('hero-emblem'),
      'flame-mask': BuiltinTex.createCanvas('flame-mask'),
      'text-label': BuiltinTex.createCanvas('text-label', { text: 'SHADER', fontSize: 64, strokeWidth: 8 }),
      'rainbow-lut': BuiltinTex.createCanvas('rainbow-lut'),
      'white': BuiltinTex.createCanvas('white')
    };

    var cache = new Map();       // itemId -> { dataUrl, ok, flavor, error }
    var itemById = new Map();    // itemId -> catalogItem
    var urgentQueue = [];        // High-priority IDs (clicked / hovered / visible)
    var normalQueue = [];        // Background pre-bake queue
    var queuedSet = new Set();

    var paused = false;
    var busy = false;
    var timerId = null;
    var totalCount = 0;
    var doneCount = 0;

    function notifyProgress() {
      onProgress({
        done: doneCount,
        total: totalCount,
        remaining: urgentQueue.length + normalQueue.length,
        paused: paused,
        active: busy || urgentQueue.length > 0 || normalQueue.length > 0
      });
    }

    function setItems(items) {
      itemById.clear();
      urgentQueue = [];
      normalQueue = [];
      queuedSet.clear();

      var list = items || [];
      totalCount = list.length;
      doneCount = 0;

      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        itemById.set(it.id, it);
        if (cache.has(it.id)) {
          doneCount++;
        } else {
          normalQueue.push(it.id);
          queuedSet.add(it.id);
        }
      }

      notifyProgress();
      scheduleNext(120);
    }

    function getCached(itemId) {
      return cache.get(itemId) || null;
    }

    function setExternalThumbnail(itemId, dataUrl, ok, flavor) {
      var existed = cache.has(itemId);
      cache.set(itemId, { dataUrl: dataUrl, ok: !!ok, flavor: flavor || 'sprite' });
      // Remove from pending queues if already supplied by main viewport
      queuedSet.delete(itemId);
      var ui = urgentQueue.indexOf(itemId);
      if (ui >= 0) urgentQueue.splice(ui, 1);
      var ni = normalQueue.indexOf(itemId);
      if (ni >= 0) normalQueue.splice(ni, 1);
      if (!existed && itemById.has(itemId)) doneCount++;
      onThumbnailReady(itemId, cache.get(itemId));
      notifyProgress();
    }

    function invalidate(itemId, rebakeImmediately) {
      if (cache.has(itemId)) {
        cache.delete(itemId);
        if (doneCount > 0) doneCount--;
      }
      if (itemById.has(itemId)) {
        prioritize(itemId);
        if (rebakeImmediately) scheduleNext(16);
      }
    }

    function rebakeAll() {
      cache.clear();
      setItems(Array.from(itemById.values()));
    }

    function prioritize(itemId) {
      if (!itemId || !itemById.has(itemId) || cache.has(itemId)) return;
      var ni = normalQueue.indexOf(itemId);
      if (ni >= 0) normalQueue.splice(ni, 1);
      var ui = urgentQueue.indexOf(itemId);
      if (ui >= 0) urgentQueue.splice(ui, 1);
      urgentQueue.unshift(itemId);
      queuedSet.add(itemId);
      scheduleNext(16);
    }

    function setPaused(p) {
      paused = !!p;
      notifyProgress();
      if (!paused) scheduleNext(60);
    }

    function isPaused() { return paused; }

    function scheduleNext(delayMs) {
      if (paused || busy || !renderer) return;
      if (urgentQueue.length === 0 && normalQueue.length === 0) {
        notifyProgress();
        return;
      }
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(function () {
        timerId = null;
        if (paused || busy) return;
        if (urgentQueue.length > 0) {
          processNextJob();
        } else if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(function () {
            if (!paused && !busy) processNextJob();
          }, { timeout: 250 });
        } else {
          processNextJob();
        }
      }, delayMs || 45);
    }

    async function bakeOneItem(item) {
      var effectSource = '';
      var mtlRaw = null;

      if (item.kind === 'builtin') {
        effectSource = item.source || '';
      } else {
        if (item.mtlUrl) {
          try {
            var mr = await fetch(item.mtlUrl, { cache: 'no-store' });
            if (mr.ok) mtlRaw = await mr.json();
          } catch (_) {}
        }
        if (item.effectUrl) {
          try {
            var er = await fetch(item.effectUrl, { cache: 'no-store' });
            if (er.ok) effectSource = await er.text();
          } catch (_) {}
        } else if (item.builtinEffectId) {
          var bi = Compiler.BUILTIN_EFFECTS_24.find(function (b) { return b.id === item.builtinEffectId; });
          if (bi) effectSource = bi.source;
        }
      }

      if (!effectSource) {
        return { dataUrl: null, ok: false, flavor: item.flavor || 'sprite', error: 'No .effect source' };
      }

      var parsed = Compiler.parseEffect(effectSource, { customChunks: getCustomChunks() });
      var parsedMtl = null;
      if (mtlRaw) {
        try { parsedMtl = Compiler.parseMaterial(mtlRaw); } catch (_) {}
      }

      var techIdx = (parsedMtl && parsedMtl.techniqueIndex < parsed.techniques.length) ? parsedMtl.techniqueIndex : 0;
      var tech = parsed.techniques[techIdx] || parsed.techniques[0];
      var pass = tech && tech.passes[0];
      if (!pass) {
        return { dataUrl: null, ok: false, flavor: item.flavor || 'sprite', error: parsed.yamlError || 'No pass' };
      }

      // Build defines
      var defines = {};
      pass.defines.forEach(function (d) {
        if (parsedMtl && Object.prototype.hasOwnProperty.call(parsedMtl.defines, d)) {
          defines[d] = !!parsedMtl.defines[d];
        } else if (d === 'USE_TEXTURE' && pass.flavor !== 'spine') {
          defines[d] = true;
        } else {
          defines[d] = false;
        }
      });

      // Build uniform values at lively sample time t = 1.35s
      var sampleTime = 1.35;
      var values = {};
      pass.properties.forEach(function (p) {
        if (p.isSampler) return;
        var v = Array.isArray(p.defaultValue) ? p.defaultValue.slice() : p.defaultValue;
        if (parsedMtl && parsedMtl.props && parsedMtl.props[p.name] !== undefined && parsedMtl.props[p.name] !== null) {
          var mv = parsedMtl.props[p.name];
          if (typeof mv !== 'object' || Array.isArray(mv)) {
            v = Array.isArray(mv) ? mv.slice() : mv;
          }
        }
        if (p.autoTimeHint) {
          if (Array.isArray(v) && p.autoTimeHint.component >= 0) {
            v = v.slice();
            v[p.autoTimeHint.component] = sampleTime;
          } else if (!Array.isArray(v)) {
            v = sampleTime;
          }
        }
        // Give static preview-only shaders like SpineWhiteFlash or TowerCollapse a subtle showcase value if at 0
        if (p.name === 'u_flash' && Array.isArray(v) && v[0] === 0) {
          v = [0.48, v[1], v[2], v[3]];
        }
        if (p.name === 'u_params' && /TowerCollapse/i.test(item.name || '') && Array.isArray(v) && v[0] === 0) {
          v = [0.72, v[1], v[2], v[3]];
        }
        values[p.name] = v;
      });

      var built = Compiler.buildPassShaders(pass, defines);
      var comp = renderer.compileProgram(built.vert, built.frag, built.defineLineCount);
      if (!comp.ok) {
        return { dataUrl: null, ok: false, flavor: pass.flavor, error: 'Compile error' };
      }

      // Bind fitting test texture
      var mainKind = 'hero-emblem';
      if (pass.flavor === 'label') mainKind = 'text-label';
      else if (/ApexFlameSprite/i.test(item.name || '')) mainKind = 'flame-mask';
      else if (pass.flavor === 'procedural') mainKind = 'white';

      renderer.setTexture('texture', cachedCanvases[mainKind], { label: mainKind, filter: 'linear', wrap: 'clamp' });
      pass.samplers.forEach(function (s) {
        if (s === 'texture') return;
        var k = /grad|lut|rainbow/i.test(s) ? 'rainbow-lut' : 'white';
        renderer.setTexture(s, cachedCanvases[k], { label: k, filter: 'linear', wrap: 'clamp' });
      });

      // Fit quad aspect nicely into 144x144 tile
      var qw = 128, qh = 128;
      if (pass.flavor === 'label') { qw = 136; qh = 56; }
      else if (pass.quadHint) {
        var aspect = pass.quadHint.width / Math.max(1, pass.quadHint.height);
        if (aspect >= 1) { qw = 130; qh = Math.round(130 / aspect); }
        else { qh = 130; qw = Math.round(130 * aspect); }
      } else if (/Atmosphere/i.test(item.name || '')) {
        qw = 96; qh = 132;
      }

      renderer.setQuadSize(qw, qh);
      renderer.fitCamera(0.88);
      renderer.render({
        pass: pass,
        time: sampleTime,
        dt: 0.016,
        frameCount: 80,
        values: values
      });

      var dataUrl = offscreenCanvas.toDataURL('image/webp', 0.88);
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        dataUrl = offscreenCanvas.toDataURL('image/png');
      }
      return { dataUrl: dataUrl, ok: true, flavor: pass.flavor };
    }

    async function processNextJob() {
      if (paused || busy || !renderer) return;
      var nextId = urgentQueue.length > 0 ? urgentQueue.shift() : normalQueue.shift();
      if (!nextId) {
        notifyProgress();
        return;
      }
      queuedSet.delete(nextId);
      if (cache.has(nextId)) {
        scheduleNext(10);
        return;
      }
      var item = itemById.get(nextId);
      if (!item) {
        scheduleNext(10);
        return;
      }

      busy = true;
      try {
        var res = await bakeOneItem(item);
        cache.set(nextId, res);
        doneCount++;
        onThumbnailReady(nextId, res);
      } catch (err) {
        cache.set(nextId, { dataUrl: null, ok: false, flavor: item.flavor || 'sprite', error: String(err) });
        doneCount++;
        onThumbnailReady(nextId, cache.get(nextId));
      } finally {
        busy = false;
        notifyProgress();
        scheduleNext(urgentQueue.length > 0 ? 18 : 50);
      }
    }

    return {
      setItems: setItems,
      getCached: getCached,
      setExternalThumbnail: setExternalThumbnail,
      prioritize: prioritize,
      invalidate: invalidate,
      rebakeAll: rebakeAll,
      setPaused: setPaused,
      isPaused: isPaused
    };
  }

  global.ShaderThumbnailBaker = { create: createShaderBaker };
}(typeof self !== 'undefined' ? self : this));
